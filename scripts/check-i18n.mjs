import fs from "node:fs";
import path from "node:path";

const localesDir = path.resolve(process.cwd(), "src/locales");
const vi = JSON.parse(fs.readFileSync(path.join(localesDir, "vi.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(localesDir, "en.json"), "utf8"));

const flatten = (obj, prefix = "") => {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      Object.assign(out, flatten(v, key));
    } else {
      out[key] = String(v);
    }
  }
  return out;
};

const stripPluralSuffix = (key) => key.replace(/_(zero|one|two|few|many|other)$/, "");

const viFlat = flatten(vi);
const enFlat = flatten(en);

const viBaseKeys = new Set(Object.keys(viFlat).map(stripPluralSuffix));
const enBaseKeys = new Set(Object.keys(enFlat).map(stripPluralSuffix));

const missingInEn = [...viBaseKeys].filter((k) => !enBaseKeys.has(k));
const missingInVi = [...enBaseKeys].filter((k) => !viBaseKeys.has(k));

const vietnameseRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const vietnameseInEn = Object.entries(enFlat)
  .filter(([, value]) => vietnameseRegex.test(value))
  .map(([key, value]) => `${key}: ${value}`);

const placeholderDiffs = [];
for (const key of Object.keys(viFlat)) {
  if (!(key in enFlat)) continue;
  const pv = (viFlat[key].match(/\{\{[^}]+\}\}/g) || []).sort().join(",");
  const pe = (enFlat[key].match(/\{\{[^}]+\}\}/g) || []).sort().join(",");
  if (pv !== pe) {
    placeholderDiffs.push(`${key} (vi=[${pv}] vs en=[${pe}])`);
  }
}

let failed = false;
if (missingInEn.length > 0) {
  failed = true;
  console.error("Missing in en.json:", missingInEn);
}
if (missingInVi.length > 0) {
  failed = true;
  console.error("Missing in vi.json:", missingInVi);
}
if (vietnameseInEn.length > 0) {
  failed = true;
  console.error("Vietnamese characters found in en.json:", vietnameseInEn);
}
if (placeholderDiffs.length > 0) {
  failed = true;
  console.error("Interpolation placeholder mismatches:", placeholderDiffs);
}

if (failed) {
  process.exit(1);
}

console.log(`i18n check passed: ${Object.keys(viFlat).length} vi keys, ${Object.keys(enFlat).length} en keys.`);
