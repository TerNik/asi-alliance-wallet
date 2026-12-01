import { init } from "@keplr-wallet/background";
import {
  RNEnv,
  RNMessageRequesterInternalToUI,
  RNRouterBackground,
} from "../router";
import { AsyncKVStore } from "../common";
import scrypt from "react-native-scrypt";
import { Buffer } from "buffer/";

import TransportBLE from "@ledgerhq/react-native-hw-transport-ble";
import { Platform } from "react-native";
import { ChainIdHelper } from "@keplr-wallet/cosmos";

import { BACKGROUND_PORT } from "@keplr-wallet/router";

import { CommunityChainInfoRepo, EmbedChainInfos } from "../config";
import {
  getLastUsedLedgerDeviceId,
  setLastUsedLedgerDeviceId,
} from "utils/ledger";

const router = new RNRouterBackground(RNEnv.produceEnv);
const uiRequester = new RNMessageRequesterInternalToUI();

const { initFn } = init(
  router,
  (prefix: string) => new AsyncKVStore(prefix),
  uiRequester,
  uiRequester,
  EmbedChainInfos,
  [
    "https://app.osmosis.zone",
    "https://www.stargaze.zone",
    "https://app.umee.cc",
    "https://junoswap.com",
    "https://frontier.osmosis.zone",
  ],
  ["https://wallet.keplr.app"],
  [],
  {},
  [],
  CommunityChainInfoRepo,
  {
    create: (params: {
      iconRelativeUrl?: string;
      title: string;
      message: string;
    }) => {
      console.log(`Notification: ${params.title}, ${params.message}`);
    },
  },
  () => {
    // TODO
  },
  "",
  {
    commonCrypto: {
      scrypt: async (text, params) =>
        Buffer.from(
          await scrypt(
            Buffer.from(text).toString("hex"),
            params.salt,
            params.n,
            params.r,
            params.p,
            params.dklen,
            "hex"
          ),
          "hex"
        ),
    },
    getDisabledChainIdentifiers: async () => {
      const legacyConfig = await new AsyncKVStore("store_chain_config").get<{
        disabledChains: string[];
      }>("chain_info_in_ui_config");
      const disabledChains = legacyConfig?.disabledChains;
      if (Array.isArray(disabledChains)) {
        return disabledChains;
      }
      return EmbedChainInfos.filter((chainInfo) => chainInfo.hideInUI).map(
        (chainInfo) => ChainIdHelper.parse(chainInfo.chainId).identifier
      );
    },
  },
  { platform: "mobile", mobileOS: Platform.OS },
  true,
  "",
  undefined,
  undefined,
  {
    defaultMode: "ble",
    platform: "mobile",
    transportIniters: {
      ble: async (deviceId?: string) => {
        const lastDeviceId = await getLastUsedLedgerDeviceId();

        if (!deviceId && !lastDeviceId) {
          throw new Error("Device id is empty");
        }

        if (!deviceId) {
          deviceId = lastDeviceId;
        }

        if (deviceId && deviceId !== lastDeviceId) {
          await setLastUsedLedgerDeviceId(deviceId);
        }

        return await TransportBLE.open(deviceId);
      },
    },
  }
);

void router.listen(BACKGROUND_PORT, initFn).catch((error) => {
  console.error("Mobile background initialization failed", error);
});
