/* ============================================================
   PixelAbs Tools — Telegram TinyASR language & model registry.
   Single source of truth for the UI selector, Web Worker, and
   Cache API storage. Kept in sync with pixelabs-api/asr_languages.json.
   Models are downloaded strictly on demand (never bundled).
   ============================================================ */
"use strict";

var TINYASR_CONFIG = {
  "sourceRepo": "dkaraush/tinyasr",
  "pinnedCommit": "c2e03f26442ab2e4b9e14c3919a85eede2f86d84",
  "baseUrl": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models",
  "sampleRate": 16000,
  "channels": 1,
  "vad": {
    "file": "silero_vad.onnx",
    "archiveFile": "silero_vad.onnx.gz",
    "sizeBytes": 1936861,
    "sha256": "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
    "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/silero_vad.onnx.gz"
  },
  "para": {
    "file": "tinypar.tpar",
    "archiveFile": "tinypar.tpar.gz",
    "sizeBytes": 714848,
    "sha256": "e8b35212b43fd673de7fd86ced813fe44a2b126132a52b1c394d227e04917f4c",
    "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tinypar.tpar.gz"
  },
  "languages": [
    {
      "code": "en",
      "name": "English",
      "modelFile": "en-ru-uk.tzf",
      "archiveFile": "en-ru-uk.tzf.gz",
      "sizeMb": 33.4,
      "sizeBytes": 33400935,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-ru-uk.tzf.gz"
    },
    {
      "code": "af",
      "name": "Afrikaans",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "sq",
      "name": "Albanian",
      "modelFile": "ro-sq.tzf",
      "archiveFile": "ro-sq.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36809390,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ro-sq.tzf.gz"
    },
    {
      "code": "am",
      "name": "Amharic",
      "modelFile": "am.tzf",
      "archiveFile": "am.tzf.gz",
      "sizeMb": 36.7,
      "sizeBytes": 36730123,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/am.tzf.gz"
    },
    {
      "code": "ar-DZ",
      "name": "Arabic (Algeria)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-EG",
      "name": "Arabic (Egypt)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-Gulf",
      "name": "Arabic (Gulf)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-IQ",
      "name": "Arabic (Iraq)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-Levantine",
      "name": "Arabic (Levantine)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-LY",
      "name": "Arabic (Libya)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-MR",
      "name": "Arabic (Mauritania)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-MA",
      "name": "Arabic (Morocco)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar",
      "name": "Arabic (Standard)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-SD",
      "name": "Arabic (Sudan)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-TN",
      "name": "Arabic (Tunisia)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "ar-YE",
      "name": "Arabic (Yemen)",
      "modelFile": "ar.tzf",
      "archiveFile": "ar.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31288207,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ar.tzf.gz"
    },
    {
      "code": "hy",
      "name": "Armenian",
      "modelFile": "ka-hy.tzf",
      "archiveFile": "ka-hy.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36813389,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ka-hy.tzf.gz"
    },
    {
      "code": "as",
      "name": "Assamese",
      "modelFile": "gu-bn-pa-si-or-as.tzf",
      "archiveFile": "gu-bn-pa-si-or-as.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38290793,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/gu-bn-pa-si-or-as.tzf.gz"
    },
    {
      "code": "az",
      "name": "Azerbaijani",
      "modelFile": "tr-az.tzf",
      "archiveFile": "tr-az.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31313514,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tr-az.tzf.gz"
    },
    {
      "code": "ba",
      "name": "Bashkir",
      "modelFile": "tt-ba.tzf",
      "archiveFile": "tt-ba.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37754690,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tt-ba.tzf.gz"
    },
    {
      "code": "be",
      "name": "Belarusian",
      "modelFile": "be.tzf",
      "archiveFile": "be.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36771925,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/be.tzf.gz"
    },
    {
      "code": "bn",
      "name": "Bengali",
      "modelFile": "bn.tzf",
      "archiveFile": "bn.tzf.gz",
      "sizeMb": 35.8,
      "sizeBytes": 35834382,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bn.tzf.gz"
    },
    {
      "code": "bs",
      "name": "Bosnian",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "bg",
      "name": "Bulgarian",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "my",
      "name": "Burmese",
      "modelFile": "my.tzf",
      "archiveFile": "my.tzf.gz",
      "sizeMb": 35.8,
      "sizeBytes": 35838550,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/my.tzf.gz"
    },
    {
      "code": "yue",
      "name": "Cantonese",
      "modelFile": "yue.tzf",
      "archiveFile": "yue.tzf.gz",
      "sizeMb": 39.7,
      "sizeBytes": 39728127,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/yue.tzf.gz"
    },
    {
      "code": "zh-Hans",
      "name": "Chinese (Simplified)",
      "modelFile": "zh.tzf",
      "archiveFile": "zh.tzf.gz",
      "sizeMb": 37.2,
      "sizeBytes": 37248441,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/zh.tzf.gz"
    },
    {
      "code": "zh-Hant",
      "name": "Chinese (Traditional)",
      "modelFile": "zh.tzf",
      "archiveFile": "zh.tzf.gz",
      "sizeMb": 37.2,
      "sizeBytes": 37248441,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/zh.tzf.gz"
    },
    {
      "code": "hr",
      "name": "Croatian",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "cs",
      "name": "Czech",
      "modelFile": "pl-cs-sk.tzf",
      "archiveFile": "pl-cs-sk.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31813790,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/pl-cs-sk.tzf.gz"
    },
    {
      "code": "da",
      "name": "Danish",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "nl",
      "name": "Dutch",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "et",
      "name": "Estonian",
      "modelFile": "hu-fi-et.tzf",
      "archiveFile": "hu-fi-et.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37774766,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hu-fi-et.tzf.gz"
    },
    {
      "code": "fi",
      "name": "Finnish",
      "modelFile": "hu-fi-et.tzf",
      "archiveFile": "hu-fi-et.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37774766,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hu-fi-et.tzf.gz"
    },
    {
      "code": "fr",
      "name": "French",
      "modelFile": "fr-de.tzf",
      "archiveFile": "fr-de.tzf.gz",
      "sizeMb": 32.3,
      "sizeBytes": 32274593,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/fr-de.tzf.gz"
    },
    {
      "code": "ka",
      "name": "Georgian",
      "modelFile": "ka-hy.tzf",
      "archiveFile": "ka-hy.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36813389,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ka-hy.tzf.gz"
    },
    {
      "code": "de",
      "name": "German",
      "modelFile": "fr-de.tzf",
      "archiveFile": "fr-de.tzf.gz",
      "sizeMb": 32.3,
      "sizeBytes": 32274593,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/fr-de.tzf.gz"
    },
    {
      "code": "el",
      "name": "Greek",
      "modelFile": "el.tzf",
      "archiveFile": "el.tzf.gz",
      "sizeMb": 35.8,
      "sizeBytes": 35845004,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/el.tzf.gz"
    },
    {
      "code": "gu",
      "name": "Gujarati",
      "modelFile": "gu-bn-pa-si-or-as.tzf",
      "archiveFile": "gu-bn-pa-si-or-as.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38290793,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/gu-bn-pa-si-or-as.tzf.gz"
    },
    {
      "code": "he",
      "name": "Hebrew",
      "modelFile": "he.tzf",
      "archiveFile": "he.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37799563,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/he.tzf.gz"
    },
    {
      "code": "hi",
      "name": "Hindi",
      "modelFile": "hi-mr-ur.tzf",
      "archiveFile": "hi-mr-ur.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31845599,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hi-mr-ur.tzf.gz"
    },
    {
      "code": "hi-Deva",
      "name": "Hindi (Devanagari)",
      "modelFile": "hi-mr-ur.tzf",
      "archiveFile": "hi-mr-ur.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31845599,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hi-mr-ur.tzf.gz"
    },
    {
      "code": "hu",
      "name": "Hungarian",
      "modelFile": "hu-fi-et.tzf",
      "archiveFile": "hu-fi-et.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37774766,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hu-fi-et.tzf.gz"
    },
    {
      "code": "is",
      "name": "Icelandic",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "id",
      "name": "Indonesian",
      "modelFile": "id-ms.tzf",
      "archiveFile": "id-ms.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31307751,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/id-ms.tzf.gz"
    },
    {
      "code": "it",
      "name": "Italian",
      "modelFile": "en-es-it-pt.tzf",
      "archiveFile": "en-es-it-pt.tzf.gz",
      "sizeMb": 32.2,
      "sizeBytes": 32201841,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-es-it-pt.tzf.gz"
    },
    {
      "code": "ja",
      "name": "Japanese",
      "modelFile": "ja.tzf",
      "archiveFile": "ja.tzf.gz",
      "sizeMb": 38.8,
      "sizeBytes": 38764152,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ja.tzf.gz"
    },
    {
      "code": "ja-Hira",
      "name": "Japanese (Hiragana)",
      "modelFile": "ja.tzf",
      "archiveFile": "ja.tzf.gz",
      "sizeMb": 38.8,
      "sizeBytes": 38764152,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ja.tzf.gz"
    },
    {
      "code": "ja-Kana",
      "name": "Japanese (Katakana)",
      "modelFile": "ja.tzf",
      "archiveFile": "ja.tzf.gz",
      "sizeMb": 38.8,
      "sizeBytes": 38764152,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ja.tzf.gz"
    },
    {
      "code": "kn",
      "name": "Kannada",
      "modelFile": "ta-te-kn-ml.tzf",
      "archiveFile": "ta-te-kn-ml.tzf.gz",
      "sizeMb": 38.7,
      "sizeBytes": 38749394,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ta-te-kn-ml.tzf.gz"
    },
    {
      "code": "kk",
      "name": "Kazakh",
      "modelFile": "kk-ky.tzf",
      "archiveFile": "kk-ky.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37766871,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/kk-ky.tzf.gz"
    },
    {
      "code": "km",
      "name": "Khmer",
      "modelFile": "en-km.tzf",
      "archiveFile": "en-km.tzf.gz",
      "sizeMb": 30.1,
      "sizeBytes": 30127841,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-km.tzf.gz"
    },
    {
      "code": "ko",
      "name": "Korean",
      "modelFile": "ko.tzf",
      "archiveFile": "ko.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37771646,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ko.tzf.gz"
    },
    {
      "code": "ku-Kurmanji",
      "name": "Kurdish (Kurmanji)",
      "modelFile": "ku.tzf",
      "archiveFile": "ku.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36787172,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ku.tzf.gz"
    },
    {
      "code": "ku-Sorani",
      "name": "Kurdish (Sorani)",
      "modelFile": "ku.tzf",
      "archiveFile": "ku.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36787172,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ku.tzf.gz"
    },
    {
      "code": "ky",
      "name": "Kyrgyz",
      "modelFile": "kk-ky.tzf",
      "archiveFile": "kk-ky.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37766871,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/kk-ky.tzf.gz"
    },
    {
      "code": "lo",
      "name": "Lao",
      "modelFile": "th-lo.tzf",
      "archiveFile": "th-lo.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36804890,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/th-lo.tzf.gz"
    },
    {
      "code": "lv",
      "name": "Latvian",
      "modelFile": "lt-lv.tzf",
      "archiveFile": "lt-lv.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36807639,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/lt-lv.tzf.gz"
    },
    {
      "code": "lt",
      "name": "Lithuanian",
      "modelFile": "lt-lv.tzf",
      "archiveFile": "lt-lv.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36807639,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/lt-lv.tzf.gz"
    },
    {
      "code": "mk",
      "name": "Macedonian",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "ms",
      "name": "Malay",
      "modelFile": "id-ms.tzf",
      "archiveFile": "id-ms.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31307751,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/id-ms.tzf.gz"
    },
    {
      "code": "ml",
      "name": "Malayalam",
      "modelFile": "ta-te-kn-ml.tzf",
      "archiveFile": "ta-te-kn-ml.tzf.gz",
      "sizeMb": 38.7,
      "sizeBytes": 38749394,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ta-te-kn-ml.tzf.gz"
    },
    {
      "code": "mr",
      "name": "Marathi",
      "modelFile": "hi-mr-ur.tzf",
      "archiveFile": "hi-mr-ur.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31845599,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hi-mr-ur.tzf.gz"
    },
    {
      "code": "mr-Deva",
      "name": "Marathi (Devanagari)",
      "modelFile": "hi-mr-ur.tzf",
      "archiveFile": "hi-mr-ur.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31845599,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hi-mr-ur.tzf.gz"
    },
    {
      "code": "mn",
      "name": "Mongolian",
      "modelFile": "mn.tzf",
      "archiveFile": "mn.tzf.gz",
      "sizeMb": 36.7,
      "sizeBytes": 36715471,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/mn.tzf.gz"
    },
    {
      "code": "no-Bokmål",
      "name": "Norwegian (Bokmål)",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "no-Nynorsk",
      "name": "Norwegian (Nynorsk)",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "or",
      "name": "Odia",
      "modelFile": "gu-bn-pa-si-or-as.tzf",
      "archiveFile": "gu-bn-pa-si-or-as.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38290793,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/gu-bn-pa-si-or-as.tzf.gz"
    },
    {
      "code": "fa",
      "name": "Persian",
      "modelFile": "fa.tzf",
      "archiveFile": "fa.tzf.gz",
      "sizeMb": 35.8,
      "sizeBytes": 35815700,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/fa.tzf.gz"
    },
    {
      "code": "pl",
      "name": "Polish",
      "modelFile": "pl-cs-sk.tzf",
      "archiveFile": "pl-cs-sk.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31813790,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/pl-cs-sk.tzf.gz"
    },
    {
      "code": "pt",
      "name": "Portuguese",
      "modelFile": "en-es-it-pt.tzf",
      "archiveFile": "en-es-it-pt.tzf.gz",
      "sizeMb": 32.2,
      "sizeBytes": 32201841,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-es-it-pt.tzf.gz"
    },
    {
      "code": "pa",
      "name": "Punjabi",
      "modelFile": "gu-bn-pa-si-or-as.tzf",
      "archiveFile": "gu-bn-pa-si-or-as.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38290793,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/gu-bn-pa-si-or-as.tzf.gz"
    },
    {
      "code": "ro",
      "name": "Romanian",
      "modelFile": "ro-sq.tzf",
      "archiveFile": "ro-sq.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36809390,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ro-sq.tzf.gz"
    },
    {
      "code": "ru",
      "name": "Russian",
      "modelFile": "en-ru-uk.tzf",
      "archiveFile": "en-ru-uk.tzf.gz",
      "sizeMb": 33.4,
      "sizeBytes": 33400935,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-ru-uk.tzf.gz"
    },
    {
      "code": "sr",
      "name": "Serbian (Cyrillic)",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "sr_latn",
      "name": "Serbian (Latin)",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "si",
      "name": "Sinhala",
      "modelFile": "gu-bn-pa-si-or-as.tzf",
      "archiveFile": "gu-bn-pa-si-or-as.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38290793,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/gu-bn-pa-si-or-as.tzf.gz"
    },
    {
      "code": "sk",
      "name": "Slovak",
      "modelFile": "pl-cs-sk.tzf",
      "archiveFile": "pl-cs-sk.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31813790,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/pl-cs-sk.tzf.gz"
    },
    {
      "code": "sl",
      "name": "Slovenian",
      "modelFile": "bg-sr-hr-bs-sl-mk.tzf",
      "archiveFile": "bg-sr-hr-bs-sl-mk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36792926,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/bg-sr-hr-bs-sl-mk.tzf.gz"
    },
    {
      "code": "es",
      "name": "Spanish",
      "modelFile": "en-es-it-pt.tzf",
      "archiveFile": "en-es-it-pt.tzf.gz",
      "sizeMb": 32.2,
      "sizeBytes": 32201841,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-es-it-pt.tzf.gz"
    },
    {
      "code": "sv",
      "name": "Swedish",
      "modelFile": "nl-sv-no-da-is-af.tzf",
      "archiveFile": "nl-sv-no-da-is-af.tzf.gz",
      "sizeMb": 38.3,
      "sizeBytes": 38278216,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/nl-sv-no-da-is-af.tzf.gz"
    },
    {
      "code": "tg",
      "name": "Tajik",
      "modelFile": "tg.tzf",
      "archiveFile": "tg.tzf.gz",
      "sizeMb": 36.7,
      "sizeBytes": 36742404,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tg.tzf.gz"
    },
    {
      "code": "ta",
      "name": "Tamil",
      "modelFile": "ta-te-kn-ml.tzf",
      "archiveFile": "ta-te-kn-ml.tzf.gz",
      "sizeMb": 38.7,
      "sizeBytes": 38749394,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ta-te-kn-ml.tzf.gz"
    },
    {
      "code": "tt",
      "name": "Tatar",
      "modelFile": "tt-ba.tzf",
      "archiveFile": "tt-ba.tzf.gz",
      "sizeMb": 37.8,
      "sizeBytes": 37754690,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tt-ba.tzf.gz"
    },
    {
      "code": "te",
      "name": "Telugu",
      "modelFile": "ta-te-kn-ml.tzf",
      "archiveFile": "ta-te-kn-ml.tzf.gz",
      "sizeMb": 38.7,
      "sizeBytes": 38749394,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/ta-te-kn-ml.tzf.gz"
    },
    {
      "code": "th",
      "name": "Thai",
      "modelFile": "th-lo.tzf",
      "archiveFile": "th-lo.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36804890,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/th-lo.tzf.gz"
    },
    {
      "code": "tr",
      "name": "Turkish",
      "modelFile": "tr-az.tzf",
      "archiveFile": "tr-az.tzf.gz",
      "sizeMb": 31.3,
      "sizeBytes": 31313514,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tr-az.tzf.gz"
    },
    {
      "code": "tk",
      "name": "Turkmen",
      "modelFile": "tk.tzf",
      "archiveFile": "tk.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36778359,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/tk.tzf.gz"
    },
    {
      "code": "uk",
      "name": "Ukrainian",
      "modelFile": "en-ru-uk.tzf",
      "archiveFile": "en-ru-uk.tzf.gz",
      "sizeMb": 33.4,
      "sizeBytes": 33400935,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/en-ru-uk.tzf.gz"
    },
    {
      "code": "ur",
      "name": "Urdu",
      "modelFile": "hi-mr-ur.tzf",
      "archiveFile": "hi-mr-ur.tzf.gz",
      "sizeMb": 31.8,
      "sizeBytes": 31845599,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/hi-mr-ur.tzf.gz"
    },
    {
      "code": "uz-Cyrl",
      "name": "Uzbek (Cyrillic)",
      "modelFile": "uz.tzf",
      "archiveFile": "uz.tzf.gz",
      "sizeMb": 34.2,
      "sizeBytes": 34192850,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/uz.tzf.gz"
    },
    {
      "code": "uz-Latin-Russian",
      "name": "Uzbek (Latin + Russian)",
      "modelFile": "uz.tzf",
      "archiveFile": "uz.tzf.gz",
      "sizeMb": 34.2,
      "sizeBytes": 34192850,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/uz.tzf.gz"
    },
    {
      "code": "uz-Latn",
      "name": "Uzbek (Latin)",
      "modelFile": "uz.tzf",
      "archiveFile": "uz.tzf.gz",
      "sizeMb": 34.2,
      "sizeBytes": 34192850,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/uz.tzf.gz"
    },
    {
      "code": "vi",
      "name": "Vietnamese",
      "modelFile": "vi.tzf",
      "archiveFile": "vi.tzf.gz",
      "sizeMb": 36.8,
      "sizeBytes": 36794081,
      "url": "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/vi.tzf.gz"
    }
  ]
};

if (typeof window !== "undefined") window.TINYASR_CONFIG = TINYASR_CONFIG;
if (typeof self !== "undefined") self.TINYASR_CONFIG = TINYASR_CONFIG;
if (typeof module !== "undefined" && module.exports) module.exports = TINYASR_CONFIG;
