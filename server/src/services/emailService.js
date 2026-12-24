const mongoose = require('mongoose')
const nodemailer = require('nodemailer')
const Setting = require('../models/settingModel')

let transporter = null
let lastSmtpKey = ''

async function getConfig() {
  const db = {}
  try {
    if (mongoose.connection?.readyState === 1) {
      const keys = ['smtp_user', 'smtp_pass', 'smtp_host', 'smtp_port', 'smtp_from', 'brevo_api_key', 'brevo_sender', 'resend_api_key']
      const docs = await Setting.find({ key: { $in: keys } }).lean()
      docs.forEach((d) => { db[d.key] = d.value })
    }
  } catch {}

  const pick = (envKey, dbKey, fallback = '') => (process.env[envKey] || db[dbKey] || fallback).trim()
  const smtpUser = pick('SMTP_USER', 'smtp_user')
  return {
    smtpUser,
    smtpPass: pick('SMTP_PASS', 'smtp_pass'),
    smtpHost: pick('SMTP_HOST', 'smtp_host', 'smtp.gmail.com'),
    smtpPort: Number(process.env.SMTP_PORT || db.smtp_port) || 587,
    smtpFrom: pick('SMTP_FROM', 'smtp_from', smtpUser ? `MockMate AI <${smtpUser}>` : ''),
    brevoKey: pick('BREVO_API_KEY', 'brevo_api_key'),
    brevoSender: pick('BREVO_SENDER', 'brevo_sender', 'zaidm1323@gmail.com'),
    resendKey: pick('RESEND_API_KEY', 'resend_api_key'),
  }
}

function getTransporter(cfg, portOverride) {
  const port = portOverride || cfg.smtpPort || 587
  const key = `${cfg.smtpHost}:${port}:${cfg.smtpUser}:${cfg.smtpPass}`
  if (transporter && lastSmtpKey === key) return transporter

  const host = cfg.smtpHost === 'smtp.gmail.com' || cfg.smtpUser?.endsWith('@gmail.com') ? 'smtp.gmail.com' : cfg.smtpHost
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    family: 4, // Force IPv4 on cloud hosts like Render
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  })
  lastSmtpKey = key
  return transporter
}

async function postJson(url, headers, body, provider) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || data.code || `${provider} HTTP ${res.status}`)
  return data
}

async function sendEmail(to, subject, text, html) {
  const cfg = await getConfig()
  const email = to.trim()
  const errors = []

  if (cfg.resendKey) {
    try {
      const data = await postJson(
        'https://api.resend.com/emails',
        { Authorization: `Bearer ${cfg.resendKey}` },
        { from: cfg.smtpFrom || 'MockMate AI <onboarding@resend.dev>', to: [email], subject, text, html },
        'Resend'
      )
      return { success: true, provider: 'resend', messageId: data.id }
    } catch (err) {
      errors.push(`Resend (${err.message})`)
    }
  }

  if (cfg.brevoKey) {
    try {
      const data = await postJson(
        'https://api.brevo.com/v3/smtp/email',
        { accept: 'application/json', 'api-key': cfg.brevoKey },
        { sender: { name: 'MockMate AI', email: cfg.brevoSender }, to: [{ email }], subject, textContent: text, htmlContent: html },
        'Brevo'
      )
      return { success: true, provider: 'brevo', messageId: data.messageId }
    } catch (err) {
      errors.push(`Brevo (${err.message})`)
    }
  }

  if (cfg.smtpUser && cfg.smtpPass) {
    const mail = { from: cfg.smtpFrom || `MockMate AI <${cfg.smtpUser}>`, to: email, subject, text, html }
    for (const port of [587, 465]) {
      try {
        const info = await getTransporter(cfg, port).sendMail(mail)
        return { success: true, provider: port === 465 ? 'smtp-465' : 'smtp', messageId: info.messageId }
      } catch (err) {
        if (port === 587) errors.push(`SMTP (${err.message})`)
      }
    }
  }

  if (!cfg.smtpUser && !cfg.brevoKey && !cfg.resendKey) {
    console.warn('[Email] No provider configured; code logged to console.')
    return { success: true, provider: 'console-only' }
  }

  const err = new Error(`Email delivery failed: ${errors.join('; ')}`)
  err.status = 503
  throw err
}

async function getEmailStatus() {
  const c = await getConfig()
  const maskEmail = (e) => (e?.includes('@') ? `${e.slice(0, 3)}----@${e.split('@')[1]}` : '--------')
  const maskKey = (k) => (k?.length > 10 ? `${k.slice(0, 8)}--------${k.slice(-4)}` : '--------')

  return {
    resend: { configured: Boolean(c.resendKey), apiKey: maskKey(c.resendKey), status: c.resendKey ? 'ready' : 'missing_key', provider: 'Resend API (HTTPS 443)' },
    brevo: { configured: Boolean(c.brevoKey), apiKey: maskKey(c.brevoKey), status: c.brevoKey ? 'ready' : 'missing_key', provider: 'Brevo API (HTTPS 443)' },
    smtp: {
      configured: Boolean(c.smtpUser && c.smtpPass),
      host: c.smtpHost,
      port: c.smtpPort,
      user: maskEmail(c.smtpUser),
      status: c.smtpUser && c.smtpPass ? 'ready' : 'missing_credentials',
      provider: 'SMTP',
    },
  }
}

async function testEmailDelivery(targetEmail) {
  const to = (targetEmail || '').trim()
  if (!to) throw new Error('Target email is required')
  const start = Date.now()
  const html = `<div style="font-family:Arial,sans-serif;background:#f8fafc;padding:24px;"><div style="max-width:500px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;"><h2 style="color:#0f172a;margin:0 0 8px;font-size:18px;">MockMate AI Email Test</h2><p style="color:#475569;font-size:14px;margin:0;">Your email configuration is working (${new Date().toISOString()}).</p></div></div>`
  const result = await sendEmail(to, 'MockMate AI - Live Email Test', `Live email test at ${new Date().toISOString()}`, html)
  return { ok: true, latencyMs: Date.now() - start, ...result, to }
}

async function sendOtpEmail(to, code, purpose) {
  if (process.env.NODE_ENV === 'development') {
    console.log(`\n[MOCKMATE OTP for ${to} (${purpose})]: ${code}\n`)
  }
  const isReset = purpose === 'reset'
  const action = isReset ? 'reset your password' : 'verify your email address'
  const title = isReset ? 'Reset your password' : 'Verify your email'
  const subject = isReset ? 'Reset your MockMate password' : 'Verify your MockMate email'
  const text = `${title}\n\nUse this one-time code to ${action}: ${code}\nThis code expires in 10 minutes.`

  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;padding:32px 16px;">
  <div style="max-width:500px;margin:0 auto;">
    <div style="font-size:20px;font-weight:700;color:#0f172a;margin-bottom:14px;">MockMate <span style="color:#2563eb;font-size:14px;">AI</span></div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <div style="color:#2563eb;font-size:11px;font-weight:700;letter-spacing:0.8px;margin-bottom:8px;">${isReset ? 'ACCOUNT SECURITY' : 'EMAIL VERIFICATION'}</div>
      <h1 style="margin:0 0 8px;color:#0f172a;font-size:22px;">${title}</h1>
      <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">Use this code to ${action}:</p>
      <div style="margin:20px 0;padding:16px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;text-align:center;">
        <div style="color:#0f172a;font-family:Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:8px;">${code}</div>
      </div>
      <p style="margin:0;color:#475569;font-size:13px;"><strong>Expires in 10 minutes.</strong> Never share this code with anyone.</p>
    </div>
  </div></body></html>`

  await sendEmail(to, subject, text, html)
}

module.exports = { sendOtpEmail, getEmailStatus, testEmailDelivery }
