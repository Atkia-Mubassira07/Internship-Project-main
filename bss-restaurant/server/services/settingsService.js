import { Settings } from '../models/Settings.js';

export async function getOrCreateSettings() {
  let settings = await Settings.findOne({ key: 'default' });
  if (!settings) {
    settings = await Settings.create({ key: 'default' });
  }
  return settings;
}
