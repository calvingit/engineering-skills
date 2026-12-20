# 筛选项排序 · 实施进度示例

依据 [需求规格](spec.md) 修订 1 和[技术方案](design.md)。更新于 YYYY-MM-DD HH:MM。

## S1 置顶预览

已完成

- [x] [AC1](spec.md#AC1)　`filter_order_test.dart`「置顶后移到首位」通过，适用于提交 abc1234。

## S2 保存顺序

已完成，待验证 AC2

- [ ] [AC2](spec.md#AC2)　提交 abc1234 的重新进入测试通过。此后读取顺序的逻辑改为优先使用缓存，旧结果已失效。当前只验证了保存后立即显示新顺序，需复测重新进入列表。

## S3 明确拒绝后恢复

未开始

- [ ] [AC3](spec.md#AC3)
- [ ] [AC4](spec.md#AC4)
