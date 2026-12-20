## UI/UX 演示 {#prototype}

原来「未读」固定排在最后。试着将它置顶，再对比保存成功和被拒绝后的顺序。

```esk-visual
{
  "id": "save-order",
  "type": "simulation",
  "data": {
    "initial": "original",
    "states": [
      {"id": "original", "label": "全部 → 待回复 → 未读"},
      {"id": "editing", "label": "未读 → 全部 → 待回复（预览）"},
      {"id": "saved", "label": "未读 → 全部 → 待回复（已保存）"},
      {"id": "rejected", "label": "全部 → 待回复 → 未读（已恢复）"}
    ],
    "transitions": [
      {"from": "original", "to": "editing", "event": "将未读置顶", "explanation": "其余筛选项相对顺序不变"},
      {"from": "editing", "to": "saved", "event": "保存成功", "explanation": "重新进入列表时未读仍在首位"},
      {"from": "editing", "to": "rejected", "event": "明确拒绝", "explanation": "提示保存失败并恢复上次保存的顺序"}
    ]
  }
}
```
