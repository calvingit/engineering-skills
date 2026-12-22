---
schemaVersion: 1
locale: zh-CN
repository: example/im-client
baseSha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
headSha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
verdict: REQUEST CHANGES
demo: true
---

# 消息发送与超时重试

**审查结论：** REQUEST CHANGES

**主要原因：** 重试时换了消息编号。如果服务端已保存第一条消息，只是回执丢失，收件人就会看到两条相同的回复。建议重试沿用首次发送的编号。

**审查范围：** 会话页的消息预览、超时重试和回执处理。

## 审查发现

### F-001　回执丢失后，手动重试会重复投递

- **严重程度：** high
- **阻塞：** true
- **位置：** `lib/messages/repository.dart:49–61`
- **触发条件：** 服务端已经保存消息 A，但回执在返回客户端的途中丢失。用户随后点击重试。
- **影响：** 客户端为本次重试分配新编号 B。只按编号去重的服务端会再保存一次，客户收到两条相同回复。
- **阻塞理由：** 重试是正常的失败恢复操作，却会造成用户可见的重复消息，属于本次改动引入的数据完整性问题。
- **证据：** 重试入口只接收消息正文，再次调用新消息的创建逻辑。失败路径中，首次写入 A 已成功，重试写入 B 也可能成功。
- **反证与限制：** 如果服务端另有跨编号去重机制，或者调用方始终复用原编号，结论需要重新评估。应核对写入记录和去重键。
- **建议方向：** 本地队列保留首次发送的编号，手动重试沿用该编号。补充回执丢失后的集成测试，断言服务端只保留一条消息。

```esk-demo id=retry title="回执丢失后重试：换新编号 vs 沿用原编号" height=300
<style>
  .wrap{display:grid;gap:10px}
  .ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}
  .ctrl button{background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:4px 10px;font:inherit;cursor:pointer}
  .ctrl button:hover{border-color:var(--accent)}
  .step{margin-left:auto;color:var(--muted)}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .card{border:1px solid var(--line);border-radius:8px;padding:10px;background:var(--panel)}
  .card h4{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:6px}
  .pill{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid currentColor}
  .bad{color:var(--bad)}.ok{color:var(--ok)}
  svg{display:block;width:100%;height:auto}
  .box{fill:var(--bg);stroke:var(--line);stroke-width:1.4}
  .lbl{fill:var(--fg);font-size:11px;font-weight:600;text-anchor:middle}
  .sub{fill:var(--muted);font-size:10px;text-anchor:middle}
  .msg{font-size:10px;font-weight:600;text-anchor:middle}
  .line{stroke:var(--line);stroke-width:1.4;stroke-dasharray:3 3}
  .foot{margin:6px 0 0;font-size:12px;color:var(--muted);min-height:1.6em}
  @media(max-width:560px){.grid{grid-template-columns:1fr}}
</style>
<div class="wrap">
  <div class="ctrl">
    <button id="toggle" type="button">暂停</button>
    <button id="replay" type="button">重播</button>
    <span class="step" id="stage" aria-live="polite">阶段 1/4 · 首次发送 A</span>
  </div>
  <div class="grid">
    <div class="card">
      <h4><span>当前实现：换编号 B 重试</span><span class="pill bad" id="res-bad">进行中</span></h4>
      <svg viewBox="0 0 280 148" aria-label="当前实现重试过程">
        <rect class="box" x="10" y="8" width="76" height="28" rx="6"/><text class="lbl" x="48" y="26">客户端</text>
        <rect class="box" x="194" y="8" width="76" height="28" rx="6"/><text class="lbl" x="232" y="26">服务端</text>
        <line class="line" x1="48" y1="36" x2="48" y2="140"/><line class="line" x1="232" y1="36" x2="232" y2="140"/>
        <g id="b1" opacity="0.2"><line x1="54" y1="54" x2="222" y2="54" stroke="var(--accent)" stroke-width="2"/><polygon points="222,50 230,54 222,58" fill="var(--accent)"/><text class="msg" x="140" y="49" fill="var(--accent)">1. 发送 id=A（已落库）</text></g>
        <g id="b2" opacity="0.2"><line x1="226" y1="78" x2="128" y2="78" stroke="var(--bad)" stroke-width="2" stroke-dasharray="4 3"/><text class="msg" x="140" y="73" fill="var(--bad)">2. 回执丢失 ✕（客户端超时）</text></g>
        <g id="b3" opacity="0.2"><line x1="54" y1="104" x2="222" y2="104" stroke="var(--bad)" stroke-width="2"/><polygon points="222,100 230,104 222,108" fill="var(--bad)"/><text class="msg" x="140" y="99" fill="var(--bad)">3. 重试分配新编号 id=B</text></g>
        <g id="b4" opacity="0.2"><rect x="174" y="116" width="98" height="24" rx="5" fill="var(--bg)" stroke="var(--bad)" stroke-width="1.5"/><text class="msg" x="223" y="132" fill="var(--bad)">落库 [A, B] · 2 条</text></g>
      </svg>
      <p class="foot" id="foot-bad">客户端发送消息 A，服务端保存成功。</p>
    </div>
    <div class="card">
      <h4><span>建议修复：沿用原编号 A</span><span class="pill ok" id="res-ok">进行中</span></h4>
      <svg viewBox="0 0 280 148" aria-label="建议修复重试过程">
        <rect class="box" x="10" y="8" width="76" height="28" rx="6"/><text class="lbl" x="48" y="26">客户端</text>
        <rect class="box" x="194" y="8" width="76" height="28" rx="6"/><text class="lbl" x="232" y="26">服务端</text>
        <line class="line" x1="48" y1="36" x2="48" y2="140"/><line class="line" x1="232" y1="36" x2="232" y2="140"/>
        <g id="g1" opacity="0.2"><line x1="54" y1="54" x2="222" y2="54" stroke="var(--accent)" stroke-width="2"/><polygon points="222,50 230,54 222,58" fill="var(--accent)"/><text class="msg" x="140" y="49" fill="var(--accent)">1. 发送 id=A（已落库）</text></g>
        <g id="g2" opacity="0.2"><line x1="226" y1="78" x2="128" y2="78" stroke="var(--warn)" stroke-width="2" stroke-dasharray="4 3"/><text class="msg" x="140" y="73" fill="var(--warn)">2. 回执丢失 ✕（客户端超时）</text></g>
        <g id="g3" opacity="0.2"><line x1="54" y1="104" x2="222" y2="104" stroke="var(--ok)" stroke-width="2"/><polygon points="222,100 230,104 222,108" fill="var(--ok)"/><text class="msg" x="140" y="99" fill="var(--ok)">3. 重试沿用原编号 id=A</text></g>
        <g id="g4" opacity="0.2"><rect x="174" y="116" width="98" height="24" rx="5" fill="var(--bg)" stroke="var(--ok)" stroke-width="1.5"/><text class="msg" x="223" y="132" fill="var(--ok)">幂等去重 [A] · 1 条</text></g>
      </svg>
      <p class="foot" id="foot-ok">客户端发送消息 A，服务端保存成功。</p>
    </div>
  </div>
</div>
<script>
  const stages = [
    {label:'阶段 1/4 · 首次发送 A', bad:'客户端发送消息 A，服务端已落库。', ok:'客户端发送消息 A，服务端已落库。', rb:'进行中', ro:'进行中'},
    {label:'阶段 2/4 · 回执丢失触发超时', bad:'回执未达客户端，界面显示发送失败。', ok:'回执未达客户端，界面显示发送失败。', rb:'超时', ro:'超时'},
    {label:'阶段 3/4 · 用户点击手动重试', bad:'重试重新生成新编号 B 并发送。', ok:'重试从本地队列复用原编号 A。', rb:'换新编号 B', ro:'沿用编号 A'},
    {label:'阶段 4/4 · 服务端去重结果对比', bad:'B 未命中去重，收件人收到两条重复消息。', ok:'A 命中幂等去重，收件人仅收到一条消息。', rb:'重复 · 2 条', ro:'去重 · 1 条'}
  ];
  let step = 0, playing = true, timer = null;
  const $ = id => document.getElementById(id);
  function render() {
    for (let i = 1; i <= 4; i++) {
      const op = i <= step + 1 ? '1' : '0.18';
      $('b' + i).setAttribute('opacity', op);
      $('g' + i).setAttribute('opacity', op);
    }
    const s = stages[step];
    $('stage').textContent = s.label;
    $('foot-bad').textContent = s.bad;
    $('foot-ok').textContent = s.ok;
    $('res-bad').textContent = s.rb;
    $('res-ok').textContent = s.ro;
  }
  function tick() {
    step = (step + 1) % stages.length;
    render();
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (playing) timer = setTimeout(tick, step === 3 ? 2200 : 1300);
  }
  $('toggle').onclick = () => {
    playing = !playing;
    $('toggle').textContent = playing ? '暂停' : '继续';
    if (playing) schedule(); else clearTimeout(timer);
  };
  $('replay').onclick = () => {
    step = 0; playing = true; $('toggle').textContent = '暂停'; render(); schedule();
  };
  render();
  schedule();
</script>
```

### F-002　读屏用户无法获知发送状态

- **严重程度：** low
- **阻塞：** false
- **位置：** `lib/messages/tile.dart:18–26`
- **触发条件：** 用户开启读屏，消息进入发送中或发送失败状态。
- **影响：** 状态仅通过图标和颜色区分，读屏只朗读消息正文，用户无法判断是否需要重试。
- **证据：** 消息正文有可访问名称，状态图标没有可朗读文字。
- **反证与限制：** 如果父节点已经合并状态说明，实际朗读可能完整。需要在真实设备上核对，静态阅读不能证明最终的无障碍行为。
- **建议方向：** 为状态文本提供可访问名称，并验证读屏能区分发送中和发送失败。

## 待澄清事项

- 服务端是否已经按客户端消息编号进行跨请求去重？如果没有，需要先确认是否能可靠取得或生成稳定的编号，再决定最小修复方式。

## 行为变化

### 点击发送后，何时显示消息？

- **变更前：** 等到服务端回执到达，才把消息加入会话。等待期间输入框不可用。
- **变更后：** 先在会话里显示「发送中」，同时清空输入框。超时后可以手动重试。
- **风险：** 超时只说明客户端没有收到回执，无法判定服务端是否已经保存消息。

## 验证结果

### 回执丢失后重试，核对服务端记录数

- **状态：** NOT RUN
- **类型：** 集成测试
- **必需：** true
- **详情：** 模拟第一次写入成功但丢弃回执，触发重试。核对两次请求使用相同编号，服务端只保留一条记录。

### 确认读屏能播报发送失败

- **状态：** NOT RUN
- **类型：** 无障碍验证
- **必需：** false
- **详情：** 在真实设备上开启读屏，触发超时并检查能否听到失败和重试提示。

## 限制

以上代码位置和失败路径来自示例，不代表已经运行过真实项目。必需验证尚未通过，因此当前结论不能作为合并或发布授权。

## 代码导读

### 发送入口如何分配编号

- **位置：** `lib/messages/composer.dart:31–38`
- **说明：** 首次发送时创建客户端编号，并将它和消息正文一起写入本地队列。

### 重试时编号在哪里变化

- **位置：** `lib/messages/repository.dart:49–61`
- **说明：** 重试只传回正文，再次走新消息的创建逻辑。修复时应复用原队列项和原编号。
