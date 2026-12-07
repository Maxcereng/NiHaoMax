# NiHaoMax — Local-First Mandarin Hanzi & HSK Trainer

A zero-dependency, offline-first Progressive Web App (PWA) built with React, Vite, and HanziWriter for mastering Simplified Chinese characters, stroke order, and vocabulary structure without relying on external CDNs or network connections.

## Key Features
- **100% Local-First Architecture:** Bundles 1,177 character stroke vector files and lexical datasets directly into the app cache via Service Workers for instant offline access anywhere.
- **Frequency & HSK Decks:** Covers the top 999 modern Chinese characters (partitioned into ranks 1–99, 100–499, and 500–999) alongside HSK 2.0 and HSK 3.0 (Levels 1–3, split into A–E and F–Z Pinyin blocks).
- **Interactive Stroke Engine:** Side-by-side Tianzige (田字格) stroke animations and stroke-order drawing quizzes powered by a custom local `charDataLoader`.
- **Anatomical & Mnemonic Word Cards:** Breaks multi-character vocabulary into morpheme status, literal meanings, component decomposition, visual memory hooks, sound tags, and micro-context sentences.
