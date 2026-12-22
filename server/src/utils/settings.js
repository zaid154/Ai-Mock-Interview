const Setting = require('../models/settingModel')

async function getSetting(key, fallback = null) {
  const doc = await Setting.findOne({ key }).lean()
  return doc ? doc.value : fallback
}

module.exports = { getSetting }
