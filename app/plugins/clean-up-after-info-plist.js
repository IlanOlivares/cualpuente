// Expo's development tools add a local network message to Info.plist, and a build
// step that removes it from release builds. Xcode writes that file only after
// putting the widgets in the app, and Expo's step runs before both, so the message
// stays in. This puts the step last and names the file, so Xcode waits for it.
// Naming it without moving the step makes a cycle, and the build fails.
// Keep this first in app.json's plugins: Expo applies the first one last, and the
// widgets' step has to exist already.
const { withXcodeProject } = require('expo/config-plugins');

const STEP = '[Expo Dev Launcher] Strip Local Network Keys for Release';
const FILE = '"$(TARGET_BUILD_DIR)/$(INFOPLIST_PATH)"';

module.exports = (config) => withXcodeProject(config, (config) => {
  const project = config.modResults;
  const phases = project.pbxNativeTargetSection()[project.getFirstTarget().uuid].buildPhases;
  const at = phases.findIndex((phase) => phase.comment === STEP);
  if (at < 0) throw new Error(`No "${STEP}" step. Expo may have changed it: see app/plugins.`);
  if (!phases.some((phase) => phase.comment === 'Embed Foundation Extensions')) throw new Error('Run this after the widgets are added: keep it first in app.json.');
  const [phase] = phases.splice(at, 1);
  phases.push(phase);
  const step = project.hash.project.objects.PBXShellScriptBuildPhase[phase.value];
  if (!step.inputPaths.includes(FILE)) step.inputPaths.push(FILE);
  return config;
});
