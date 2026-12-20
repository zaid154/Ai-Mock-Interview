const nodemailer = require('nodemailer')
const Setting = require('../models/settingModel')

let cachedTransporter = null
let lastConfigHash = ''

async function getEmailConfig() {
  const dbSettings = {}
  try {
    const mongoose = require('mongoose')
    if (mongoose.connection?.readyState === 1) {
      const docs = await Setting.find({
        key: { $in: ['smtp_user', 'smtp_pass', 'smtp_host', 'smtp_port', 'smtp_from', 'brevo_api_key', 'brevo_sender', 'resend_api_key'] },
      }).lean()
      docs.forEach((d) => {
        dbSettings[d.key] = d.value
      })
    }
  } catch (_) {}

  const smtpUser = (process.env.SMTP_USER || dbSettings.smtp_user || '').trim()
  return {
    smtpUser,
    smtpPass: (process.env.SMTP_PASS || dbSettings.smtp_pass || '').trim(),
    smtpHost: (process.env.SMTP_HOST || dbSettings.smtp_host || 'smtp.gmail.com').trim(),
    smtpPort: Number(process.env.SMTP_PORT || dbSettings.smtp_port) || 587,
    smtpFrom: (process.env.SMTP_FROM || dbSettings.smtp_from || (smtpUser ? `MockMate AI <${smtpUser}>` : '')).trim(),
    brevoKey: (process.env.BREVO_API_KEY || dbSettings.brevo_api_key || '').trim(),
    brevoSender: (process.env.BREVO_SENDER || dbSettings.brevo_sender || 'zaidm1323@gmail.com').trim(),
    resendKey: (process.env.RESEND_API_KEY || dbSettings.resend_api_key || '').trim(),
  }
}

function getTransporter(config, forcePort) {
  const port = forcePort || Number(config.smtpPort) || 587
  const hash = `${config.smtpHost}:${port}:${config.smtpUser}:${config.smtpPass}`
  if (cachedTransporter && lastConfigHash === hash) return cachedTransporter

  const isGmail = config.smtpHost === 'smtp.gmail.com' || config.smtpUser?.endsWith('@gmail.com')
  const host = isGmail ? 'smtp.gmail.com' : config.smtpHost

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    family: 4, // Enforce IPv4 to prevent ENETUNREACH on cloud hosts like Render
    auth: { user: config.smtpUser, pass: config.smtpPass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  })
  lastConfigHash = hash
  return cachedTransporter
}

async function sendEmail(to, subject, text, html) {
  const config = await getEmailConfig()
  const errors = []

  // 1. Resend API (HTTP POST over 443 — works seamlessly across all cloud hosts including Render Free Tier)
  if (config.resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.smtpFrom || 'MockMate AI <onboarding@resend.dev>',
          to: [to.trim()],
          subject,
          text,
          html,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || `Resend HTTP ${res.status}`)
      }
      const data = await res.json().catch(() => ({}))
      return { success: true, provider: 'resend', messageId: data?.id }
    } catch (err) {
      console.error(`[Email Service] Resend error:`, err.message)
      errors.push(`Resend (${err.message})`)
    }
  }

  // 2. Automated Failover: Brevo API (HTTP POST over 443)
  if (config.brevoKey) {
    try {
      const senderEmail = config.brevoSender || 'zaidm1323@gmail.com'
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { accept: 'application/json', 'api-key': config.brevoKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'MockMate AI', email: senderEmail },
          to: [{ email: to.trim() }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || errData.code || `Brevo HTTP ${res.status}`)
      }
      const data = await res.json().catch(() => ({}))
      return { success: true, provider: 'brevo', messageId: data?.messageId }
    } catch (err) {
      console.error(`[Email Service] Brevo error:`, err.message)
      errors.push(`Brevo (${err.message})`)
    }
  }

  // 3. Direct Gmail / Custom SMTP (enforce IPv4, with fallback to 465 if 587 times out)
  if (config.smtpUser && config.smtpPass) {
    try {
      const tx = getTransporter(config, 587)
      const info = await tx.sendMail({
        from: config.smtpFrom || `MockMate AI <${config.smtpUser}>`,
        to: to.trim(),
        subject,
        text,
        html,
      })
      return { success: true, provider: 'smtp', messageId: info.messageId }
    } catch (err) {
      console.error(`[Email Service] SMTP (port 587) error:`, err.message)
      errors.push(`SMTP (${err.message})`)
      // Automatic port 465 SSL fallback if 587 is blocked
      try {
        const tx465 = getTransporter(config, 465)
        const info = await tx465.sendMail({
          from: config.smtpFrom || `MockMate AI <${config.smtpUser}>`,
          to: to.trim(),
          subject,
          text,
          html,
        })
        return { success: true, provider: 'smtp-465', messageId: info.messageId }
      } catch (err465) {
        console.error(`[Email Service] SMTP (port 465) fallback error:`, err465.message)
      }
    }
  }

  // 4. Fallback when no email provider is configured
  if (!config.smtpUser && !config.brevoKey && !config.resendKey) {
    console.warn(`[Email Service] No email credentials configured in environment. Code logged to console.`)
    return { success: true, provider: 'console-only' }
  }

  const err = new Error(`Email delivery failed via all configured channels: ${errors.join('; ')}`)
  err.status = 503
  throw err
}

async function getEmailStatus() {
  const c = await getEmailConfig()
  const maskEmail = (e) => (e && e.includes('@') ? `${e.slice(0, 3)}----@${e.split('@')[1]}` : '--------')
  const maskKey = (k) => (k && k.length > 10 ? `${k.slice(0, 8)}--------${k.slice(-4)}` : '--------')

  return {
    resend: {
      configured: Boolean(c.resendKey),
      apiKey: maskKey(c.resendKey),
      status: c.resendKey ? 'ready' : 'missing_key',
      provider: 'Resend API (Cloud Native / HTTPS 443)',
    },
    brevo: {
      configured: Boolean(c.brevoKey),
      apiKey: maskKey(c.brevoKey),
      status: c.brevoKey ? 'ready' : 'missing_key',
      provider: 'Brevo API (Failover / HTTPS 443)',
    },
    smtp: {
      configured: Boolean(c.smtpUser && c.smtpPass),
      host: c.smtpHost,
      port: c.smtpPort,
      user: maskEmail(c.smtpUser),
      status: c.smtpUser && c.smtpPass ? 'ready' : 'missing_credentials',
      provider: 'Gmail SMTP (Primary)',
    },
  }
}

async function testEmailDelivery(targetEmail) {
  const to = (targetEmail || '').trim()
  if (!to) throw new Error('Target email is required')
  const start = Date.now()
  const subject = 'MockMate AI - Live Email Delivery Test'
  const text = `This is a live test email from MockMate AI.\nTimestamp: ${new Date().toISOString()}\nDelivery channel verified.`
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
      <h2 style="color:#0f172a;margin:0 0 8px;font-size:18px;">MockMate AI Email Delivery Test</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 12px;">Your email configuration is working and delivering messages.</p>
      <p style="font-size:12px;color:#94a3b8;margin:0;">Timestamp: ${new Date().toISOString()}</p>
    </div>
  </div>`

  const result = await sendEmail(to, subject, text, html)
  return { ok: true, latencyMs: Date.now() - start, ...result, to }
}

async function sendOtpEmail(to, code, purpose) {
  console.log(`\n[MOCKMATE OTP CODE for ${to} (${purpose})]: >>> ${code} <<<\n`)
  const isReset = purpose === 'reset'
  const action = isReset ? 'reset your password' : 'verify your email address'
  const title = isReset ? 'Reset your password' : 'Verify your email'
  const subject = isReset ? 'Reset your MockMate password' : 'Verify your MockMate email'
  const text = [
    `${title}\n`,
    `Use this one-time code to ${action}: ${code}`,
    'This code expires in 10 minutes and can only be used once.',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n\n')
  const html = otpEmailTemplate({ code, title, action, isReset })
  await sendEmail(to, subject, text, html)
}

function otpEmailTemplate({ code, title, action, isReset }) {
  const eyebrow = isReset ? 'ACCOUNT SECURITY' : 'WELCOME TO MOCKMATE AI'
  const footer = isReset
    ? 'If you did not request a password reset, no action is needed. Your password remains unchanged.'
    : 'If you did not create a MockMate account, you can safely ignore this email.'

  return `<!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>${title}</title>
    </head>
    <body style="margin:0;padding:0;background:#f8fafc;color:#0f172a;font-family:Arial,Helvetica,sans-serif;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f8fafc;padding:32px 16px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:520px;">
              <tr>
                <td style="padding:0 4px 16px;font-size:20px;font-weight:700;color:#0f172a;">
                  MockMate <span style="color:#2563eb;font-size:14px;">AI</span>
                </td>
              </tr>
              <tr>
                <td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:32px 28px;">
                  <div style="color:#2563eb;font-size:11px;font-weight:700;letter-spacing:0.8px;margin-bottom:10px;">${eyebrow}</div>
                  <h1 style="margin:0 0 10px;color:#0f172a;font-size:24px;line-height:1.3;">${title}</h1>
                  <p style="margin:0;color:#475569;font-size:15px;line-height:1.6;">Use the one-time code below to ${action}.</p>
                  <div style="margin:24px 0;padding:18px 16px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;text-align:center;">
                    <div style="margin-bottom:6px;color:#64748b;font-size:11px;font-weight:700;letter-spacing:0.8px;">ONE-TIME CODE</div>
                    <div style="color:#0f172a;font-family:Consolas,'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;">${code}</div>
                  </div>
                  <p style="margin:0;color:#475569;font-size:13px;line-height:1.6;">
                    <strong style="color:#0f172a;">Expires in 10 minutes.</strong> Never share this code with anyone.
                  </p>
                  <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:1.5;">
                    ${footer}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 4px 0;color:#94a3b8;font-size:12px;text-align:center;">
                  Automated security email from MockMate AI.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`
}

module.exports = { sendOtpEmail, getEmailStatus, testEmailDelivery }
