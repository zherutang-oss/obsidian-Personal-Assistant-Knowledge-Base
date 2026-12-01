# 项目中心

要交付一个明确的成果时，在本目录建同名文件夹，并在其中新建同名主页，插入[[09.系统/模板/项目主页|项目主页模板]]。主页记录交付目标、当前状态、下一步与成品位置。图片和大文件放入[[05.资源/README|资源区]]。

## 进行中

```dataview
TABLE WITHOUT ID file.link AS "项目"
FROM "04.项目"
WHERE type = "project" AND status = "active"
SORT file.name ASC
```

## 已结束

```dataview
TABLE WITHOUT ID file.link AS "项目"
FROM "04.项目"
WHERE type = "project" AND status = "archived"
SORT file.name ASC
```

新库中的项目列表为空。可先查看[[04.项目/示例-桌面拍摄/示例-桌面拍摄|虚构项目主页]]。归档步骤见[[04.项目/归档/使用方法|归档说明]]。
