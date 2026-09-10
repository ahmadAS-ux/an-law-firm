import {en} from "../src/i18n/en";import {ar} from "../src/i18n/ar";
const missing=[...Object.keys(en).filter(k=>!(k in ar)).map(k=>"ar: "+k),...Object.keys(ar).filter(k=>!(k in en)).map(k=>"en: "+k)];if(missing.length){console.error(missing.join("\n"));process.exitCode=1;}else console.log("i18n parity passed: "+Object.keys(en).length+" keys");
