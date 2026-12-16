import type { resources } from "@/lib/i18n";

export type TranslationResources = (typeof resources)["vi"]["translation"];

// Note: i18next's CustomTypeOptions module augmentation requires `strictNullChecks: true`
// in tsconfig.app.json (otherwise i18next treats `defaultNS` as `false` and requires
// `"translation:"` prefixes on every `t(...)` call). Enable once strictNullChecks is turned on:
//
// declare module "i18next" {
//   interface CustomTypeOptions {
//     defaultNS: "translation";
//     resources: (typeof resources)["vi"];
//   }
// }
