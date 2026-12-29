import { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Plus, RotateCw, Trash2, AlertCircle } from 'lucide-react';
import {
  addFlashcard,
  deleteFlashcard,
  deleteWrongAnswer,
  getDueFlashcards,
  loadFlashcards,
  loadWrongAnswers,
  reviewFlashcard,
  toggleWrongAnswerMastered,
  type FlashcardEntry,
  type WrongAnswerEntry,
} from './study-flashcards';

interface FlashcardsPanelProps {
  refreshSignal?: number;
}

export function FlashcardsReviewPanel({ refreshSignal = 0 }: FlashcardsPanelProps) {
  const [subTab, setSubTab] = useState<'cards' | 'wrong'>('cards');
  const [cards, setCards] = useState<FlashcardEntry[]>(() => loadFlashcards());
  const [wrongs, setWrongs] = useState<WrongAnswerEntry[]>(() => loadWrongAnswers());
  const [revealed, setRevealed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');

  useEffect(() => {
    setCards(loadFlashcards());
    setWrongs(loadWrongAnswers());
  }, [refreshSignal]);

  const dueCards = useMemo(() => getDueFlashcards(cards), [cards]);
  const activeCard = dueCards[0] || cards[0] || null;
  const openWrongsCount = wrongs.filter((w) => !w.mastered).length;

  const handleGrade = (grade: 'again' | 'hard' | 'good') => {
    if (!activeCard) return;
    setCards(reviewFlashcard(activeCard.id, grade));
    setRevealed(false);
  };

  const handleAddCard = () => {
    if (!newFront.trim() || !newBack.trim()) return;
    setCards(
      addFlashcard({
        category: 'custom',
        front: newFront.trim(),
        back: newBack.trim(),
        hint: '自定义学习闪卡',
      })
    );
    setNewFront('');
    setNewBack('');
    setAdding(false);
  };

  return (
    <div className="fc-panel-wrap">
      <div className="fc-head-row">
        <div className="fc-subtabs" role="tablist" aria-label="闪卡与错题本切换">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'cards'}
            className={`tcm-theme-pill ${subTab === 'cards' ? 'active' : ''}`}
            onClick={() => setSubTab('cards')}
          >
            <BookOpenCheck size={12} /> 间隔闪卡 ({dueCards.length}待复习/{cards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'wrong'}
            className={`tcm-theme-pill ${subTab === 'wrong' ? 'active' : ''}`}
            onClick={() => setSubTab('wrong')}
          >
            <AlertCircle size={12} /> 错题本 ({openWrongsCount}/{wrongs.length})
          </button>
        </div>
        {subTab === 'cards' && (
          <button
            type="button"
            className="tcm-theme-pill"
            onClick={() => setAdding((v) => !v)}
            title="新增一张自定义记忆闪卡"
          >
            <Plus size={12} /> 新卡
          </button>
        )}
      </div>

      {subTab === 'cards' && (
        <div className="fc-body">
          {adding && (
            <div className="fc-add-box">
              <input
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder="闪卡正面（问题 / 结构 / 穴位）..."
              />
              <textarea
                rows={2}
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder="闪卡背面（精准定位 / 神经支配 / 安全深度）..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button type="button" className="tcm-theme-pill" onClick={() => setAdding(false)}>
                  取消
                </button>
                <button type="button" className="tcm-action-btn" onClick={handleAddCard} style={{ padding: '4px 12px', fontSize: 11.5 }}>
                  保存闪卡
                </button>
              </div>
            </div>
          )}

          {activeCard ? (
            <div className="fc-card">
              <div className="fc-card-meta">
                <span className="fc-cat-badge">
                  {activeCard.hint || activeCard.category}
                </span>
                <span style={{ fontSize: 10.5, opacity: 0.72 }}>
                  {dueCards.length > 0 ? `今日待复习 ${dueCards.length} 张` : '今日复习已完成 · 可继续巩固'} · 间隔 {activeCard.intervalDays}天
                </span>
              </div>
              <div className="fc-front">{activeCard.front}</div>

              {!revealed ? (
                <button
                  type="button"
                  className="tcm-action-btn"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
                  onClick={() => setRevealed(true)}
                >
                  <RotateCw size={13} /> 点击翻看标准答案
                </button>
              ) : (
                <>
                  <div className="fc-back">{activeCard.back}</div>
                  <div className="fc-grade-row">
                    <button type="button" className="fc-grade again" onClick={() => handleGrade('again')}>
                      重来 (10m)
                    </button>
                    <button type="button" className="fc-grade hard" onClick={() => handleGrade('hard')}>
                      模糊 ({Math.max(1, Math.round(Math.max(1, activeCard.intervalDays) * 1.25))}天)
                    </button>
                    <button type="button" className="fc-grade good" onClick={() => handleGrade('good')}>
                      掌握 ({activeCard.reps === 0 ? 1 : activeCard.reps === 1 ? 3 : Math.max(4, Math.round(activeCard.intervalDays * activeCard.ease))}天)
                    </button>
                    <button
                      type="button"
                      className="tcm-theme-pill"
                      onClick={() => {
                        setCards(deleteFlashcard(activeCard.id));
                        setRevealed(false);
                      }}
                      title="删除此闪卡"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <p style={{ fontSize: 12, opacity: 0.75, margin: '8px 0' }}>
              暂无闪卡，点击右上角「新卡」或在任意 3D 解剖结构/穴位详情中一键「加入闪卡」。
            </p>
          )}
        </div>
      )}

      {subTab === 'wrong' && (
        <div className="fc-body">
          {wrongs.length === 0 ? (
            <p style={{ fontSize: 12, opacity: 0.78, margin: '8px 0' }}>
              错题本为空！在 OSCE 12 大病案考题、解剖综合自测或 3D 骨性标志测验中答错的题目会自动收录于此。
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {wrongs.map((w) => (
                <div key={w.id} className={`fc-wrong-item ${w.mastered ? 'mastered' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="fc-cat-badge">
                      {w.source === 'osce' ? 'OSCE病案' : w.source === 'bone' ? '3D骨性标志' : '解剖自测'} · 错 {w.reviewCount} 次
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="tcm-theme-pill"
                        onClick={() => {
                          setCards(
                            addFlashcard({
                              category: 'osce',
                              front: w.question,
                              back: `正确答案：${w.correctAnswer}\n${w.explanation}`,
                              hint: '来自错题本',
                            })
                          );
                          setSubTab('cards');
                        }}
                      >
                        转闪卡
                      </button>
                      <button
                        type="button"
                        className={`tcm-theme-pill ${w.mastered ? 'active' : ''}`}
                        onClick={() => setWrongs(toggleWrongAnswerMastered(w.id))}
                      >
                        <CheckCircle2 size={11} /> {w.mastered ? '已掌握' : '攻克'}
                      </button>
                      <button
                        type="button"
                        className="tcm-theme-pill"
                        onClick={() => setWrongs(deleteWrongAnswer(w.id))}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 6 }}>{w.question}</div>
                  <div style={{ fontSize: 11.5, color: '#ef4444', marginTop: 3 }}>你的误选：{w.wrongChoice}</div>
                  <div style={{ fontSize: 11.5, color: '#10b981', marginTop: 2 }}>正确答案：{w.correctAnswer}</div>
                  {w.explanation && <div style={{ fontSize: 11, opacity: 0.82, marginTop: 3 }}>{w.explanation}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
