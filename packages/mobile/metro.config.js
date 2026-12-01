/* eslint-disable */
const { getDefaultConfig } = require("expo/metro-config");
const { mergeConfig } = require("@react-native/metro-config");
const exclusionList = require("metro-config/src/defaults/exclusionList");
const getWorkspaces = require("get-yarn-workspaces");
const { createRequire } = require("module");
const path = require("path");

// Expo 52: required so Metro can resolve `.expo/.virtual-metro-entry`
const defaultConfig = getDefaultConfig(__dirname);

const workspaces = getWorkspaces(__dirname);

// Add additional Yarn workspace package roots to the module map
// https://bit.ly/2LHHTP0
const watchFolders = [
  path.resolve(__dirname, "../..", "node_modules"),
  ...workspaces.filter((workspaceDir) => {
    return !(workspaceDir === __dirname);
  }),
];

// Exact package path segments of the real Ledger importers, tolerant of
// hoisted or nested installs and of lib/lib-es build directories.
const LEDGER_SUBPATH_IMPORTERS = {
  "@ledgerhq/devices/hid-framing":
    /[\\/]@ledgerhq[\\/]hw-transport-web(?:hid|usb)[\\/](?:lib|lib-es)[\\/]/,
  "@ledgerhq/domain-service/signers/index":
    /[\\/]@ledgerhq[\\/]hw-app-eth[\\/](?:lib|lib-es)[\\/]/,
  "@ledgerhq/evm-tools/message/EIP712/index":
    /[\\/]@ledgerhq[\\/]hw-app-eth[\\/](?:lib|lib-es)[\\/]modules[\\/]EIP712[\\/]index\.js$/,
  "@ledgerhq/evm-tools/selectors/index":
    /[\\/]@ledgerhq[\\/]hw-app-eth[\\/](?:lib|lib-es)[\\/]utils\.js$/,
  "@ledgerhq/evm-tools/message/index":
    /[\\/]@ledgerhq[\\/]hw-app-eth[\\/](?:lib|lib-es)[\\/]modules[\\/]EIP712[\\/]utils\.js$/,
  "@ledgerhq/cryptoassets-evm-signatures/data/evm/index":
    /[\\/]@ledgerhq[\\/]hw-app-eth[\\/](?:lib|lib-es)[\\/]services[\\/]ledger[\\/]erc20\.js$/,
};

const config = {
  projectRoot: path.resolve(__dirname, "."),
  watchFolders: [
    ...new Set([...(defaultConfig.watchFolders || []), ...watchFolders]),
  ],
  watcher: {
    // Explicitly define watcher to override any unstable/default options from Sentry/Metro.
    // This resolves the 'unstable_autoSaveCache' warning by using stable alternatives.
    healthCheck: {
      enabled: true,
      interval: 5000, // Similar to debounceMs – checks watcher health every 5s.
      timeout: 10000, // Adjust as needed.
    },
  },
  resolver: {
    resolveRequest: (context, moduleName, platform) => {
      // Match the built workspace subpath used by mobile TypeScript and Jest.
      if (moduleName === "@keplr-wallet/background/chains/default-chain") {
        moduleName = "@keplr-wallet/background/build/chains/default-chain";
      }
      // The Expo resolver runs without package exports. Only these named
      // Ledger importers request subpaths that only importer-relative Node
      // resolution maps to their actual (possibly nested) packages. Resolve
      // them for Android/iOS and keep the default resolver for everything
      // else: no global export setting, alias, pin or builtin fallback.
      if (
        (platform === "android" || platform === "ios") &&
        LEDGER_SUBPATH_IMPORTERS[moduleName] &&
        LEDGER_SUBPATH_IMPORTERS[moduleName].test(
          context.originModulePath || ""
        )
      ) {
        const resolved = createRequire(context.originModulePath).resolve(
          moduleName
        );
        return context.resolveRequest(context, resolved, platform);
      }
      return context.resolveRequest(context, moduleName, platform);
    },
    // For react-native-svg-transformer
    assetExts: defaultConfig.resolver.assetExts.filter((ext) => ext !== "svg"),
    sourceExts: [...defaultConfig.resolver.sourceExts, "svg"],
    // To prevent multiple React instances, block the one in this package and use root's.
    blockList: exclusionList([/packages\/mobile\/node_modules\/react\/.*/]),
    extraNodeModules: {
      ...(defaultConfig.resolver.extraNodeModules || {}),
      crypto: path.resolve(
        __dirname,
        "./node_modules/expo-standard-web-crypto"
      ),
      "node:crypto": path.resolve(
        __dirname,
        "./node_modules/expo-standard-web-crypto"
      ),
      buffer: path.resolve(__dirname, "./node_modules/buffer"),
      stream: path.resolve(__dirname, "./node_modules/stream-browserify"),
      string_decoder: path.resolve(__dirname, "./node_modules/string_decoder"),
      path: path.resolve(__dirname, "./node_modules/path-browserify"),
      http: path.resolve(__dirname, "./node_modules/http-browserify"),
      https: path.resolve(__dirname, "./node_modules/https-browserify"),
      os: path.resolve(__dirname, "./node_modules/os-browserify"),
      zlib: require.resolve("empty-module"),
    },
  },
  transformer: {
    babelTransformerPath: require.resolve("react-native-svg-transformer"),
  },
};

module.exports = mergeConfig(defaultConfig, config);
