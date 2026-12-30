// Keeps the widgets current while the app is closed. The system decides when
// this really runs; every 15 minutes is the most often it will.
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { getNow } from '../data/api';
import { firstPrefs } from '../data/prefs';
import { write } from '../data/storage';
import { showOnWidgets } from './show';

const NAME = 'refresh-widgets';

export async function refreshWidgets() {
  const { reading, rest } = await getNow();
  const more = await rest;
  write('last', reading);
  showOnWidgets({ reading, recent: more?.recent || [], drive: more?.drive || null }, firstPrefs());
}

TaskManager.defineTask(NAME, async () => {
  try { await refreshWidgets(); return BackgroundTask.BackgroundTaskResult.Success; }
  catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});
BackgroundTask.registerTaskAsync(NAME, { minimumInterval: 15 }).catch(() => {}); // unavailable on the simulator
