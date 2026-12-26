const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

/**
 * Ensures ExpoModulesWorkletsAdapter receives WORKLETS_STABLE_API_TARGET
 * required by react-native-worklets 0.15+ under Expo SDK 58 / Xcode 27.
 */
module.exports = function withWorkletsStableApi(config) {
  return withDangerousMod(config, [
    "ios",
    (modConfig) => {
      const podfilePath = path.join(modConfig.modRequest.platformProjectRoot, "Podfile");
      if (!fs.existsSync(podfilePath)) return modConfig;

      const marker = "WORKLETS_STABLE_API_TARGET";
      let content = fs.readFileSync(podfilePath, "utf8");
      if (content.includes(marker)) return modConfig;

      const snippet = `
    # Ensure ExpoModulesWorkletsAdapter defines WORKLETS_STABLE_API_TARGET as a C string literal
    installer.pods_project.targets.each do |pod_target|
      next unless pod_target.name == 'ExpoModulesWorkletsAdapter'
      pod_target.build_configurations.each do |build_config|
        %w[OTHER_CFLAGS OTHER_CPLUSPLUSFLAGS].each do |flag_key|
          flags = build_config.build_settings[flag_key] || '$(inherited)'
          flags = flags.join(' ') if flags.is_a?(Array)
          unless flags.include?('WORKLETS_STABLE_API_TARGET')
            build_config.build_settings[flag_key] = "#{flags} -DWORKLETS_STABLE_API_TARGET=\\\\\\"0.14.0\\\\\\""
          end
        end
      end
    end
`;
      content = content.replace(
        /(\s*post_install do \|installer\|[\s\S]*?)(\n\s*end\n)/,
        `$1${snippet}$2`,
      );
      fs.writeFileSync(podfilePath, content, "utf8");
      return modConfig;
    },
  ]);
};
