// Each row contains the English and Simplified Chinese labels for one UI key.
const visualLabels={
 "architecture": ["Architecture", "架构图"],
 "architectureHint": ["Inferred structure, not execution evidence. Select a component to inspect its role.", "架构根据代码推断，不能作为执行证据。选择组件可查看其职责。"],
 "flow": ["Flowchart", "流程图"],
 "flowHint": ["Modeled paths. Select a step for details. Branch conditions are listed below.", "选择步骤查看详情。下方列出了模型中的分支条件。"],
 "sequence": ["Sequence", "时序图"],
 "sequenceHint": ["Modeled order, not a runtime trace. Expand a message to inspect the step.", "图中展示推测的消息顺序。展开消息可查看步骤详情。"],
 "simulation": ["State model", "状态模型"],
 "simulationHint": ["Illustrative behavior simulation. This does not execute the reviewed implementation.", "仅模拟行为，不会执行被审查的代码。"],
 "reset": ["Reset", "重置"],
 "state": ["Current state: ", "当前状态："],
 "transitions": ["All modeled transitions", "全部状态转换"],
 "visual": ["Visual diff", "界面对比"],
 "visualHint": ["Compare matching viewports. Illustrations are not evidence; captures retain their reported provenance.", "请在相同视口下对比。示意图不能作为证据，截图来源见说明。"],
 "beforeAlt": ["Before: ", "变更前："],
 "afterAlt": ["After: ", "变更后："],
 "split": ["Before / after split: ", "调整前后对比分界线："],
 "capture": ["Reported capture", "报告截图"],
 "illustration": ["Illustration", "示意图"],
 "environment": ["Environment: ", "环境："],
 "provenance": ["Provenance: ", "来源："],
 "mismatch": [" — Images failed to load or have unequal dimensions; split comparison disabled.", "。图片加载失败或尺寸不一致，已停用滑动对比。"],
 "theme": ["Theme", "主题"],
 "light": ["Light", "浅色"],
 "dark": ["Dark", "深色"],
 "system": ["Follow system", "跟随系统"],
 "noThemeStorage": ["Theme applies to this page; preference could not be saved.", "主题仅在本页生效，无法保存偏好。"],
 "before": ["Before", "变更前"],
 "after": ["After", "变更后"],
 "layer": ["Layer {0}", "第 {0} 层"],
 "architectureDiagram": ["architecture diagram", "架构图"],
 "flowDiagram": ["flow diagram", "流程图"],
 "sequenceDiagram": ["sequence diagram", "时序图"],
 "simulationDiagram": ["simulation diagram", "状态图"],
 "added": ["added", "新增"],
 "removed": ["removed", "已移除"],
 "unchanged": ["unchanged", "无变化"],
};
const labels={
 ...visualLabels,
 "title": ["Interactive review", "交互式代码审查"],
 "demo": ["Illustrative fixture — not execution evidence", "模拟示例，不能作为执行证据"],
 "overview": ["Overview", "审查概览"],
 "unknowns": ["Open questions", "待澄清事项"],
 "limitations": ["Limitations", "限制"],
 "tour": ["Code tour", "代码导读"],
 "evidence": ["Evidence", "验证证据"],
 "findings": ["Findings", "审查发现"],
 "changes": ["Behavior changes", "行为变化"],
 "model": ["Explanation / model of behavior, not execution evidence.", "此处展示行为模型，不能作为执行证据。"],
 "checks": ["Verification results", "验证结果"],
 "show": ["Show", "显示"],
 "all": ["All findings", "全部问题"],
 "blocking": ["Blocking", "阻塞"],
 "repo": [" · Code review", " · 代码审查"],
 "ai": ["Verdict: ", "审查结论 · "],
 "scope": ["Scope: ", "审查范围："],
 "type": ["Type: ", "类型："],
 "nonblocking": ["Non-blocking", "非阻塞"],
 "counter": ["Evidence & counterexample", "证据与反例"],
 "evidenceLabel": ["Evidence", "证据"],
 "trigger": ["Trigger", "触发条件"],
 "impact": ["Impact", "影响"],
 "blockingReason": ["Blocking rationale", "阻塞理由"],
 "recommendation": ["Recommended direction", "建议方向"],
 "history": ["Review history", "审查历史"],
 "historyHint": ["Reports are compared by stable finding ID. An absent finding is not proof that it was resolved.", "按问题 ID 对比各轮报告。本轮未报告的问题仍需验证是否已解决。"],
 "current": ["Current · ", "本轮 · "],
 "recheck": ["Recheck", "复验结果"],
 "resolved": ["Verified resolved", "已验证解决"],
 "still_present": ["Still present", "仍然存在"],
 "unverified": ["Not verified", "未复验"],
 "APPROVE": ["APPROVE", "批准"],
 "REQUEST CHANGES": ["REQUEST CHANGES", "要求修改"],
 "INCONCLUSIVE": ["INCONCLUSIVE", "暂无法下结论"],
 "NOT RUN": ["NOT RUN", "未执行"],
 "PASS": ["PASS", "通过"],
 "FAIL": ["FAIL", "失败"],
 "critical": ["critical", "严重"],
 "high": ["high", "高"],
 "medium": ["medium", "中"],
 "low": ["low", "低"],
 "new": ["new", "新增"],
 "changed": ["changed", "已变更"],
 "not_reported": ["not reported", "本轮未报告"],
 "round": ["{0} blockers · {1}/{2} required checks passed", "{0} 个阻塞问题 · 必需验证项通过 {1}/{2}"],
 "totals": ["{0} blocking · {1} non-blocking", "{0} 个阻塞问题 · {1} 个非阻塞问题"],
 "gaps": ["Required checks without a pass: {0}", "尚无通过记录的必需检查：{0} 项"],
 "required": ["Required", "必需"],
 "counterpoint": ["Counterevidence", "反证与限制"],
 "count": ["{0} of {1}", "显示 {0} 项，共 {1} 项"],
};

export function validateLocale(locale){
 if(locale!=='en'&&locale!=='zh-CN')throw Error('Required locale must be en or zh-CN');
}

export function messagesFor(locale,source=labels){
 validateLocale(locale);
 const index=locale==='en'?0:1;
 return Object.fromEntries(Object.entries(source).map(([key,pair])=>[key,pair[index]]));
}

export function specMessages(locale){
 const messages=messagesFor(locale,visualLabels);
 messages.simulationHint=locale==='zh-CN'?'选择操作，观察结果。重置后可试另一条路径。':'Choose an action to see the result. Reset to try another path.';
 return messages;
}
