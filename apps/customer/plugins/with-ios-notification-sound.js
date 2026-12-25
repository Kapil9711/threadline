const { IOSConfig, withXcodeProject } = require('expo/config-plugins');

/** Adds the source notification WAV to the generated iOS app target's resources. */
module.exports = function withIosNotificationSound(config) {
  return withXcodeProject(config, (modConfig) => {
    const project = modConfig.modResults;
    const filepath = '../assets/tone/notification.wav';
    if (!project.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath,
        groupName: modConfig.modRequest.projectName,
        project,
        isBuildFile: true,
      });
    }
    return modConfig;
  });
};
