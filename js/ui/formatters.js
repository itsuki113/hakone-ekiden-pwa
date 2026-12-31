// 表示用フォーマッター群
window.HAKONE_UI = window.HAKONE_UI || {};

window.HAKONE_UI.Formatters = (() => {
  // 秒数 -> mm:ss.s 表示（60分超えも箱根駅伝の慣例通り 68:30.0 形式で表示）
  function formatTime(sec) {
    if (sec === null || sec === undefined || Number.isNaN(sec)) return '--:--.-';
    const clamped = Math.max(0, sec);
    const totalTenths = Math.round(clamped * 10);
    const mins = Math.floor(totalTenths / 600);
    const remTenths = totalTenths % 600;
    const secs = Math.floor(remTenths / 10);
    const tenths = remTenths % 10;
    const secStr = String(secs).padStart(2, '0');
    return `${mins}:${secStr}.${tenths}`;
  }

  function formatDurationJp(sec) {
    const abs = Math.round(Math.abs(sec));
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    if (m > 0) return `${m}分${s}秒`;
    return `${s}秒`;
  }

  function formatTurnDate(turn) {
    return `${turn.year}年 ${turn.month}月 ${turn.week}週`;
  }

  function formatStatValue(val) {
    return Number(val || 0).toFixed(1);
  }

  function formatCourseTags(tags) {
    const labels = {
      track: 'トラック',
      road: 'ロード',
      uphill: '上り',
      downhill: '下り',
      up_down: '起伏',
      mountain: '箱根の山',
      solo_run: '単独走',
      front_race: '先頭争い'
    };
    return (tags || []).map((t) => labels[t] || t);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return {
    formatTime,
    formatDurationJp,
    formatTurnDate,
    formatStatValue,
    formatCourseTags,
    escapeHtml
  };
})();
