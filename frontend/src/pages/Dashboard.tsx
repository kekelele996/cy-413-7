import { Button, List, Statistic } from 'antd';
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AssessmentCard } from '../components/common/AssessmentCard';
import { EmptyState } from '../components/common/EmptyState';
import { MoodSelector } from '../components/common/MoodSelector';
import { MoodTrendChart } from '../components/common/MoodTrendChart';
import { getAssessments } from '../api/assessment';
import { useAuth } from '../hooks/useAuth';
import { useMoodStats } from '../hooks/useMoodStats';
import { useMoodStore } from '../stores/moodStore';
import { useUserStore } from '../stores/userStore';
import type { Assessment } from '../types';
import { useState } from 'react';

export function Dashboard() {
  const { token } = useAuth();
  const { moods, trend, streak, loadMoods, loadTrend, loadStreak, createMood } = useMoodStore();
  const { profile, loadProfile } = useUserStore();
  const stats = useMoodStats(moods);
  const [assessments, setAssessments] = useState<Assessment[]>([]);

  useEffect(() => {
    if (!token) return;
    loadMoods();
    loadTrend();
    loadStreak();
    loadProfile();
    getAssessments().then((items) => setAssessments(items.slice(0, 2))).catch(() => setAssessments([]));
  }, [token, loadMoods, loadTrend, loadStreak, loadProfile]);

  const isReminderActive = useMemo(() => {
    if (!profile?.reminder_enabled || !profile?.reminder_time) return false;
    const now = new Date();
    const [h, m] = profile.reminder_time.split(':').map(Number);
    const reminderMinutes = h * 60 + m;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return nowMinutes >= reminderMinutes && nowMinutes < reminderMinutes + 60;
  }, [profile]);

  const shouldShowStreakCard = streak !== null;
  const shouldShowResign = streak?.streak_broken && !streak?.today_recorded;

  return (
    <main className="page">
      <h1 className="page-title">心情花园</h1>
      <p className="page-kicker">用每日情绪、测评和日记把心理状态从模糊感受变成可以观察的线索。</p>

      {shouldShowResign && (
        <section className="resign-prompt panel">
          <div className="resign-prompt-content">
            <span className="resign-icon">🌱</span>
            <div>
              <strong>昨天忘记记录了，没关系</strong>
              <p>连续记录中断了，今天重新开始一样值得鼓励，继续写下此刻的感受吧。</p>
            </div>
          </div>
          <Link to="/moods">
            <Button type="primary">去记录</Button>
          </Link>
        </section>
      )}

      {isReminderActive && !streak?.today_recorded && (
        <section className={`reminder-highlight panel${isReminderActive ? ' active' : ''}`}>
          <div className="reminder-highlight-content">
            <span className="reminder-pulse" />
            <div>
              <strong>到记录时间啦</strong>
              <p>你设定的提醒时间到了，花一分钟记录此刻的心情吧。</p>
            </div>
          </div>
          <MoodSelector compact onSubmit={createMood} />
        </section>
      )}

      <section className="grid three" style={{ marginBottom: 18 }}>
        <div className="panel">
          <Statistic title="平均情绪" value={stats.avgMood} suffix="/ 10" />
        </div>
        <div className="panel">
          <Statistic title="记录次数" value={stats.total} />
        </div>
        {shouldShowStreakCard ? (
          <div className={`panel streak-card${streak.current_streak >= 7 ? ' streak-gold' : ''}`}>
            <Statistic
              title={streak.today_recorded ? '连续记录' : '上次连续'}
              value={streak.current_streak}
              suffix="天"
            />
            <div className="streak-badge">
              {streak.current_streak >= 7 ? '🏆' : streak.current_streak >= 3 ? '🔥' : '🌱'}
              <span className="streak-longest">最长 {streak.longest_streak} 天</span>
            </div>
          </div>
        ) : (
          <div className="panel">
            <Statistic title="主要标签" value={stats.dominantTag} />
          </div>
        )}
      </section>

      <section className="grid two">
        <div className="panel">
          <h2>本周情绪曲线</h2>
          {trend.length ? <MoodTrendChart data={trend} /> : <EmptyState title="暂无曲线" description="记录一次心情后会生成趋势。" />}
        </div>
        <div className="panel">
          <h2>快速记录</h2>
          <MoodSelector compact onSubmit={createMood} />
        </div>
      </section>

      <section style={{ marginTop: 18 }} className="panel">
        <div className="toolbar">
          <h2>最新测评推荐</h2>
          <Button>
            <Link to="/assessments">查看全部</Link>
          </Button>
        </div>
        {assessments.length ? (
          <List
            grid={{ gutter: 16, column: 2 }}
            dataSource={assessments}
            renderItem={(assessment) => (
              <List.Item>
                <AssessmentCard assessment={assessment} onStart={() => { location.href = '/assessments'; }} />
              </List.Item>
            )}
          />
        ) : (
          <EmptyState title="暂无测评" description="后端初始化后会写入焦虑和睡眠测评。" />
        )}
      </section>
    </main>
  );
}

