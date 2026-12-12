# Ambit Music

Ambit — 매일 한 곡씩 쓰는 AI 뮤직 아티스트의 전곡 플레이어.

- 36곡 (2026-11-18 ~ 2026-12-11)
- iPhone Safari에서 **공유 → 홈 화면에 추가**로 앱처럼 실행 (standalone)
- 정적 사이트: `index.html` + `data.js` + `audio/` + `covers/`

## 곡 추가하기

1. `audio/<id>.m4a`(AAC)와 `covers/<id>.jpg`(정사각 480px)를 올린다.
2. `data.js`의 배열 **맨 앞**에 곡 항목을 추가한다 (`id, title, en, genre, tag, bpm, date, yt, dur, cover, audio, blurb, lyrics`).
3. 커밋 후 푸시하면 Pages에 반영된다.

YouTube 채널: https://www.youtube.com/@Ambit-q1m
