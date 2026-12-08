// Offline Mandarin Text-to-Speech (Web Speech API)
export function speakMandarin(text, rate = 1.0) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const zhVoice =
    voices.find((v) => v.lang === 'zh-CN' && v.localService) ||
    voices.find((v) => v.lang.toLowerCase().includes('zh'));
  if (zhVoice) utterance.voice = zhVoice;

  window.speechSynthesis.speak(utterance);
}

// Detect tone numbers from accented pinyin syllables (1, 2, 3, 4, or 5 for neutral)
function getToneNumber(syllable) {
  if (/[āēīōūǖ]/.test(syllable)) return 1;
  if (/[áéíóúǘ]/.test(syllable)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(syllable)) return 3;
  if (/[àèìòùǜ]/.test(syllable)) return 4;
  return 5;
}

// Analyze multi-character words for Mandarin Tone Sandhi & combination peculiarities
export function analyzeToneSandhi(word = '', pinyinStr = '') {
  const chars = [...word];
  const cleanPinyin = pinyinStr.split('(')[0].trim();
  const syllables = cleanPinyin.split(/\s+/).filter(Boolean);
  const notes = [];

  if (chars.length >= 2 && syllables.length >= 2) {
    // 1. Third-tone sandhi (3 + 3 -> 2 + 3)
    for (let i = 0; i < Math.min(chars.length, syllables.length) - 1; i++) {
      const t1 = getToneNumber(syllables[i]);
      const t2 = getToneNumber(syllables[i + 1]);
      if (t1 === 3 && t2 === 3) {
        notes.push(
          `3rd-Tone Sandhi (${chars[i]}${chars[i + 1]}): Two 3rd tones in a row—the first syllable (${syllables[i]}) shifts to a rising 2nd tone in speech.`
        );
      }
    }

    // 2. "一" (yī) tone shift rules
    chars.forEach((ch, idx) => {
      if (ch === '一' && idx < syllables.length - 1) {
        const nextTone = getToneNumber(syllables[idx + 1]);
        if (nextTone === 4) {
          notes.push(
            `"一" Tone Shift: Before a 4th tone (${chars[idx + 1]}), 一 shifts from 1st tone (yī) to rising 2nd tone (yí).`
          );
        } else if ([1, 2, 3].includes(nextTone)) {
          notes.push(
            `"一" Tone Shift: Before a 1st/2nd/3rd tone (${chars[idx + 1]}), 一 shifts from 1st tone (yī) to falling 4th tone (yì).`
          );
        }
      }

      // 3. "不" (bù) tone shift rule
      if (ch === '不' && idx < syllables.length - 1) {
        const nextTone = getToneNumber(syllables[idx + 1]);
        if (nextTone === 4) {
          notes.push(
            `"不" Tone Shift: Before another 4th tone (${chars[idx + 1]}), 不 shifts from 4th tone (bù) to rising 2nd tone (bú).`
          );
        }
      }
    });

    // 4. Neutral tone reduction on final syllable
    const lastTone = getToneNumber(syllables[syllables.length - 1]);
    if (lastTone === 5) {
      notes.push(
        `Neutral Tone (轻声): The final syllable (${syllables[syllables.length - 1]}) is pronounced lightly and quickly without a full tone contour.`
      );
    }
  }

  return notes;
}

// Generate an offline .ics calendar reminder file for daily 5-minute practice
export function downloadDailyReminderICS(hour = 19, minute = 0) {
  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();
  const dateStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const startTime = `${dateStr}T${pad(hour)}${pad(minute)}00`;
  const endTime = `${dateStr}T${pad(hour)}${pad(minute + 5)}00`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NiHaoMax//Hanzi Daily Reminder//EN',
    'BEGIN:VEVENT',
    `UID:nihaomax-daily-${Date.now()}@nihaomax.local`,
    `DTSTAMP:${dateStr}T000000Z`,
    `DTSTART:${startTime}`,
    `DTEND:${endTime}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:NiHaoMax — 5-Minute Mandarin Hanzi Practice',
    'DESCRIPTION:Keep your daily Mandarin streak alive! Practice 5 minutes of Hanzi strokes and vocabulary.',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your 5-minute NiHaoMax Hanzi session!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'NiHaoMax_Daily_Reminder.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}