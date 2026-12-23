const { generateJson } = require('./geminiClient')
const { escapeRegex } = require('../../utils/text')

const COMMON_SKILLS = [
  'JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'MongoDB',
  'PostgreSQL', 'Python', 'Java', 'AWS', 'Docker', 'Next.js',
  'Redux', 'Git', 'REST API', 'System Design',
]

// Turn raw resume PDF text into structured JSON (or keyword fallback if AI fails)
async function extractResumeContext(rawText) {
  if (!rawText?.trim()) return null
  const snippet = rawText.replace(/\s+/g, ' ').trim().slice(0, 3500)
  const toList = (a) => (Array.isArray(a) ? a.map((v) => String(v).trim()).filter(Boolean) : [])

  try {
    const prompt = `Extract JSON: { "name": string, "summary": string, "skills": string[], "projects": [{ "name": string, "technologies": string[], "description": string }], "experience": [{ "role": string, "company": string, "duration": string }] }\nResume:\n"""${snippet}"""`
    const data = await generateJson(prompt, 4000)
    if (data && typeof data === 'object') {
      return {
        name: String(data.name || '').trim(),
        summary: String(data.summary || '').trim(),
        skills: toList(data.skills),
        experience: Array.isArray(data.experience) ? data.experience : [],
        projects: Array.isArray(data.projects) ? data.projects : [],
        education: Array.isArray(data.education) ? data.education : [],
        certifications: toList(data.certifications),
      }
    }
  } catch {
    // Fall back to keyword matching below
  }

  const lower = snippet.toLowerCase()
  const found = COMMON_SKILLS.filter((s) =>
    new RegExp(`(^|[^a-z0-9])${escapeRegex(s.toLowerCase())}([^a-z0-9]|$)`).test(lower)
  )

  return {
    name: 'Candidate',
    summary: 'Software engineering candidate.',
    skills: found.length ? found : ['Fullstack Development', 'Problem Solving', 'System Design'],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
  }
}

// Build a short text summary from parsed resume for question prompts
function resolveResumeSnippet(resume, role = '', category = 'General') {
  if (!resume) return ''
  if (typeof resume === 'string') return resume.slice(0, 1200)

  const keywords = `${role} ${category}`.toLowerCase()
  const skills = Array.isArray(resume.skills) ? resume.skills : []
  const matched = skills.filter((s) => s.toLowerCase().split(' ').some((w) => w.length > 2 && keywords.includes(w)))
  const topSkills = (matched.length >= 2 ? matched : skills).slice(0, 8)
  const projects = (Array.isArray(resume.projects) ? resume.projects : [])
    .filter((p) => !/mock\s*mate/i.test(p.name || ''))
    .slice(0, 2)

  return [
    resume.name && `Candidate: ${resume.name}`,
    topSkills.length && `Skills: ${topSkills.join(', ')}`,
    projects.length && `Projects: ${projects.map((p) => `${p.name} (${(p.technologies || []).join(', ')})`).join(' | ')}`,
    resume.experience?.[0]?.role && `Experience: ${resume.experience[0].role} at ${resume.experience[0].company || 'Company'}`,
  ]
    .filter(Boolean)
    .join('\n')
}

module.exports = { extractResumeContext, resolveResumeSnippet }
