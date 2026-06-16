import { Button, Form, Input, Select, Statistic, Switch, TimePicker } from 'antd';
import { useEffect } from 'react';
import { AvatarUploader } from '../components/common/AvatarUploader';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../hooks/useAuth';
import { useUserStore } from '../stores/userStore';
import dayjs from 'dayjs';

export function Profile() {
  const { token, user, logout } = useAuth();
  const { report, loadReport, updateProfile, updateReminder } = useUserStore();

  useEffect(() => {
    if (token) loadReport();
  }, [token, loadReport]);

  const profile = report?.user || user;

  const reminderTime = profile?.reminder_time
    ? dayjs(profile.reminder_time, 'HH:mm:ss')
    : dayjs('21:00', 'HH:mm');

  const reminderEnabled = profile?.reminder_enabled ?? true;

  if (!profile) {
    return (
      <main className="page">
        <h1 className="page-title">个人中心</h1>
        <EmptyState title="未获取到用户资料" description="请确认后端认证接口可用。" />
      </main>
    );
  }

  return (
    <main className="page">
      <h1 className="page-title">个人中心</h1>
      <p className="page-kicker">维护个人资料，并查看情绪、测评和日记的心理报告汇总。</p>

      <section className="grid two">
        <div className="panel profile-band">
          <AvatarUploader user={profile} onChange={(avatar) => updateProfile({ avatar })} />
          <Form
            layout="vertical"
            initialValues={profile}
            onFinish={(values) => updateProfile(values)}
          >
            <Form.Item name="nickname" label="昵称">
              <Input />
            </Form.Item>
            <Form.Item name="gender" label="性别">
              <Input />
            </Form.Item>
            <Button type="primary" htmlType="submit">保存资料</Button>
            <Button style={{ marginLeft: 8 }} onClick={logout}>退出</Button>
          </Form>
        </div>
        <div className="panel">
          <h2>心理报告汇总</h2>
          <div className="grid three">
            <Statistic title="平均情绪" value={report?.avg_mood || 0} />
            <Statistic title="测评次数" value={report?.assessment_count || 0} />
            <Statistic title="日记篇数" value={report?.journal_count || 0} />
          </div>
        </div>
      </section>

      <section className="panel reminder-settings" style={{ marginTop: 18 }}>
        <h2>每日情绪记录提醒</h2>
        <p className="muted" style={{ marginBottom: 16 }}>设定每天提醒你记录情绪的时间，帮助你养成持续记录的习惯。</p>
        <div className="reminder-settings-row">
          <div className="reminder-settings-field">
            <label>开启提醒</label>
            <Switch
              checked={reminderEnabled}
              onChange={(checked) => updateReminder(profile.reminder_time ?? '21:00:00', checked)}
            />
          </div>
          <div className="reminder-settings-field">
            <label>提醒时间</label>
            <TimePicker
              format="HH:mm"
              value={reminderTime}
              disabled={!reminderEnabled}
              onChange={(time) => {
                if (time) {
                  updateReminder(time.format('HH:mm:ss'), reminderEnabled);
                }
              }}
            />
          </div>
          <div className="reminder-settings-field">
            <label>快速选择</label>
            <Select
              value={reminderTime.format('HH:mm')}
              disabled={!reminderEnabled}
              onChange={(val) => updateReminder(`${val}:00`, reminderEnabled)}
              options={[
                { value: '08:00', label: '早上 8:00' },
                { value: '12:00', label: '中午 12:00' },
                { value: '18:00', label: '傍晚 18:00' },
                { value: '21:00', label: '晚上 21:00' },
                { value: '22:00', label: '夜间 22:00' },
              ]}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

