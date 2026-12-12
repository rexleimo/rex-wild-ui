import { useState } from 'react';
import { Badge, Button, Card, Checkbox, Segmented, Slider, Skeleton, Switch, TextArea, TextField, Theme } from '../src';
import type { ColorScheme, Wildness } from '../src';
import { DemoSelect } from './demo-select';
import { catalog } from './catalog';

const modes = [{ value:'restrained',label:'克制' }, { value:'standard',label:'标准' }, { value:'wild',label:'狂野' }] as const;
const scenes = [{ value:'tools',label:'工具站' }, { value:'editorial',label:'博客' }, { value:'reader',label:'阅读器' }, { value:'forms',label:'表单台' }] as const;
type Scene = typeof scenes[number]['value'];
const copy: Record<Scene, { index:string; name:string; title:string; body:string; placeholder:string; action:string }> = {
  tools: { index:'01', name:'UTILITY / 现场工作台', title:'把素材变成结果。', body:'表单有边界，主操作有手感。先设定输出名称，再提交一条本地演示记录。', placeholder:'例如：物料索引', action:'创建记录' },
  editorial: { index:'02', name:'EDITORIAL / 杂志编辑部', title:'把想法写成一页。', body:'用安静的纸面承载内容。创作入口用朱砂红，分类和说明退后一步。', placeholder:'例如：冬日工作手记', action:'保存草稿' },
  forms: { index:'04', name:'FORMS / 参数校准台', title:'把控件逐个试一遍。', body:'下拉框把凹槽和键帽合在一个外框。滑块支持拖动，也支持键盘细调。', placeholder:'例如：调参记录', action:'保存设置' },
  reader: { index:'03', name:'READING / 长文阅读室', title:'给阅读留一点白。', body:'不让控件抢走正文。把需要反复使用的书签、开关和字号调节放在触手可及的地方。', placeholder:'例如：第十四章笔记', action:'保存笔记' },
};

export default function Examples() {
  const [scheme, setScheme] = useState<ColorScheme>('light');
  const [wildness, setWildness] = useState<Wildness>('wild');
  const [scene, setScene] = useState<Scene>('tools');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scale, setScale] = useState(16);
  const changeScene = (next: string) => { setScene(next as Scene); setError(''); setNotice(''); setScale(16); };
  const c = copy[scene];
  return <Theme className="workbench" scheme={scheme} wildness={wildness}>
    <div className="sheet">
      <header className="masthead">
        <div className="mast-brand">W<span aria-hidden="true"> ↘</span> <span className="mast-desc">WILD UI</span></div>
        <div className="actions"><a className="rw-pressable" href="#/">组件文档</a><a className="rw-pressable" href="https://github.com/inkloom-im/wild-ui">GitHub ↗</a></div>
      </header>
      <main>
        <section className="lead" aria-labelledby="lead-title">
          <div>
            <p className="eyebrow">FIELD SPECIMEN / 001 · REACT COMPONENTS</p>
            <h1 id="lead-title">触觉<br className="small-only" />编辑部<span>。</span></h1>
            <p className="intro">纸面的秩序，陶瓷的手感。用同一套组件，做工具、写内容、留住阅读的安静。</p>
          </div>
          <div className="stamp"><strong>{catalog.length}</strong><span>PRIMITIVES<br />3 INTENSITIES</span></div>
        </section>
        <nav className="rw-ai-toolbar" aria-label="业务场景">
          <a className="rw-pressable" href="#/patterns/ai-workbench">AI 对话工作台 ↗</a>
          <a className="rw-pressable" href="#/patterns/task-queue">后台任务队列 ↗</a>
          <a className="rw-pressable" href="#/patterns/model-admin">模型服务管理台 ↗</a>
        </nav>
        <div className="calibrator">
          <Segmented label="演示场景" options={scenes} value={scene} onValueChange={changeScene} />
          <div className="mode">
            <Segmented label="界面张力" options={modes} value={wildness} onValueChange={v => setWildness(v as Wildness)} />
            <Switch label="暗色" checked={scheme === 'dark'} onChange={e => setScheme(e.currentTarget.checked ? 'dark' : 'light')} />
          </div>
        </div>
        <div className="work-grid">
          <section className="feature" aria-labelledby="scene-title">
            <Card className="scene-card">
              <p className="eyebrow"><span>{c.index}</span> {c.name}</p>
              <h2 id="scene-title">{c.title}</h2>
              <p>{c.body}</p>
              <form key={scene} noValidate onSubmit={e => {
                e.preventDefault();
                const title = String(new FormData(e.currentTarget).get('title') ?? '').trim();
                setError(title ? '' : '先输入一个名称。');
                setNotice(title ? '已保存演示记录：' + title : '');
              }}>
                <TextField name="title" label="名称" placeholder={c.placeholder} required error={error || undefined}
                  onChange={() => { if (error) setError(''); }} />
                <TextArea label="备注" name="notes" rows={2} placeholder="可选：留一点上下文" />
                {scene === 'forms' && <div className="field-pair">
                  <DemoSelect name="format" label="输出格式" defaultValue="text" options={[{ value: 'text', label: '纯文本' }, { value: 'md', label: 'Markdown' }, { value: 'json', label: 'JSON' }]} />
                  <Slider label="预览字号" name="scale" min={12} max={24} step={1} value={scale} onChange={e => setScale(e.currentTarget.valueAsNumber)} description={`${scale} px · 范围 12–24 px`} />
                </div>}
                <Checkbox name="keep" label="保留当前设置" defaultChecked />
                <div className="actions">
                  <Button type="submit">{c.action}</Button>
                  <Button variant="secondary" type="reset" onClick={() => { setError(''); setNotice(''); setScale(16); }}>重置</Button>
                </div>
                <output role="status">{notice}</output>
              </form>
            </Card>
          </section>
          <aside aria-label="组件样板">
            <Card className="spec-card">
              <p className="eyebrow">FINISH / 表面样板</p>
              <h2>状态得看得见。</h2>
              <div className="tags"><Badge>默认</Badge><Badge tone="info">进行中</Badge><Badge tone="success">完成</Badge><Badge tone="warning">待确认</Badge><Badge tone="danger">失败</Badge></div>
              <hr />
              <div className="actions"><Button variant="danger" size="sm" onClick={() => setNotice('仅演示危险操作，未删除数据。')}>危险操作</Button><Button variant="quiet" size="sm" disabled>不可用</Button></div>
              <hr />
              <div aria-label="加载占位视觉示例" className="spec-skeleton">
                <span className="eyebrow">LOADING / 骨架</span>
                <Skeleton style={{width:'90%'}}/><Skeleton style={{width:'71%'}}/><Skeleton style={{width:'45%'}}/>
              </div>
            </Card>
          </aside>
        </div>
      </main>
      <footer><span>REX / DESIGN SYSTEM LAB</span><span>0.1.0 · TACTILE EDITORIAL</span></footer>
    </div>
  </Theme>;
}
