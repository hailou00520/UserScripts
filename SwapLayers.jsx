#target photoshop

/**
 * 图层位置/尺寸互换脚本
 * 支持两种模式：
 *   模式一：完全互换（位置 + 尺寸）
 *   模式二：仅互换位置（尺寸保持不变）
 */

// ============================================
// 工具函数
// ============================================

/**
 * 获取当前文档中所有选中图层的ID列表
 * @returns {Array<number>} 选中图层的ID数组
 */
function getSelectedLayerIDs() {
    var ids = [];
    try {
        var ref = new ActionReference();
        ref.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        var desc = executeActionGet(ref);

        if (desc.hasKey(stringIDToTypeID("targetLayers"))) {
            // 多个图层被选中
            var list = desc.getList(stringIDToTypeID("targetLayers"));
            for (var i = 0; i < list.count; i++) {
                try {
                    var layerRef = list.getReference(i);
                    var layerDesc = executeActionGet(layerRef);
                    ids.push(layerDesc.getInteger(stringIDToTypeID("layerID")));
                } catch (e) {
                    // 跳过无法获取ID的图层
                }
            }
        }

        // 如果没有 targetLayers 键，可能是单个图层被选中
        if (ids.length === 0) {
            try {
                ids.push(app.activeDocument.activeLayer.id);
            } catch (e) {}
        }
    } catch (e) {
        // 静默处理错误，由调用方检查结果
    }
    return ids;
}

/**
 * 根据图层ID递归查找图层对象（支持图层组内的图层）
 * @param {Document|LayerSet} parent - 父级文档或图层组
 * @param {number} id - 要查找的图层ID
 * @returns {Layer|null} 找到的图层对象，或 null
 */
function findLayerByID(parent, id) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        if (layer.id === id) {
            return layer;
        }
        // 如果是图层组，递归查找子图层
        if (layer.typename === "LayerSet") {
            var found = findLayerByID(layer, id);
            if (found) return found;
        }
    }
    return null;
}

// ============================================
// 核心功能
// ============================================

/**
 * 执行图层交换操作
 * @param {Layer} layerA - 第一个图层
 * @param {Layer} layerB - 第二个图层
 * @param {number} mode - 交换模式：1=完全互换，2=仅换位置
 */
function performSwap(layerA, layerB, mode) {
    var doc = app.activeDocument;

    // 保存当前活动图层，操作完成后恢复
    var originalActiveLayer = doc.activeLayer;

    try {
        // 获取两个图层的边界框信息（基于像素单位）
        // bounds 格式：[left, top, right, bottom] — 四个值均为 UnitValue 类型
        var boundsA = layerA.bounds;
        var boundsB = layerB.bounds;

        // 提取左上角坐标（使用 .value 获取纯数值，单位为像素）
        var leftA = boundsA[0].value;
        var topA  = boundsA[1].value;
        var leftB = boundsB[0].value;
        var topB  = boundsB[1].value;

        // 计算宽高
        var widthA  = boundsA[2].value - leftA;
        var heightA = boundsA[3].value - topA;
        var widthB  = boundsB[2].value - leftB;
        var heightB = boundsB[3].value - topB;

        // 检查图层尺寸是否有效
        if (widthA <= 0 || heightA <= 0 || widthB <= 0 || heightB <= 0) {
            alert("错误：图层尺寸无效（宽或高为0）！\n请确保两个图层都有有效内容。");
            return;
        }

        if (mode === 1) {
            // ==========================================
            // 模式一：完全互换（位置 + 尺寸）
            // ==========================================

            // 先处理图层A：移动到B的位置，再缩放到B的尺寸
            doc.activeLayer = layerA;
            var deltaX = leftB - leftA;
            var deltaY = topB - topA;
            layerA.translate(deltaX, deltaY);  // 将图层A的左上角移动到B的原始位置

            var scaleX = (widthB / widthA) * 100;
            var scaleY = (heightB / heightA) * 100;
            layerA.resize(scaleX, scaleY, AnchorPosition.TOPLEFT);  // 以左上角为锚点缩放到B的尺寸

            // 再处理图层B：移动到A的位置，再缩放到A的尺寸
            doc.activeLayer = layerB;
            deltaX = leftA - leftB;
            deltaY = topA - topB;
            layerB.translate(deltaX, deltaY);  // 将图层B的左上角移动到A的原始位置

            scaleX = (widthA / widthB) * 100;
            scaleY = (heightA / heightB) * 100;
            layerB.resize(scaleX, scaleY, AnchorPosition.TOPLEFT);  // 以左上角为锚点缩放到A的尺寸

        } else {
            // ==========================================
            // 模式二：仅互换位置（尺寸不变）
            // ==========================================

            // 图层A移动到B的位置，保持原尺寸
            doc.activeLayer = layerA;
            var deltaX = leftB - leftA;
            var deltaY = topB - topA;
            layerA.translate(deltaX, deltaY);

            // 图层B移动到A的位置，保持原尺寸
            doc.activeLayer = layerB;
            deltaX = leftA - leftB;
            deltaY = topA - topB;
            layerB.translate(deltaX, deltaY);
        }

    } catch (e) {
        alert("交换操作执行失败！\n错误信息：" + e.toString());
    } finally {
        // 恢复原始活动图层
        try {
            doc.activeLayer = originalActiveLayer;
        } catch (e) {}
    }
}

/**
 * 显示模式选择对话框
 * @returns {number|null} 1=模式一，2=模式二，null=用户取消
 */
function showModeDialog() {
    var dlg = new Window("dialog", "图层交换 — 模式选择");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 10;
    dlg.margins = 16;

    // 标题说明
    var titleText = dlg.add("statictext", undefined, "请选择图层交换模式：");
    titleText.alignment = "left";

    // 模式选择面板
    var panel = dlg.add("panel", undefined, "交换模式");
    panel.orientation = "column";
    panel.alignChildren = "left";
    panel.spacing = 6;
    panel.margins = 12;

    var radio1 = panel.add("radiobutton", undefined, "模式一：完全互换（位置 + 尺寸）");
    var radio2 = panel.add("radiobutton", undefined, "模式二：仅互换位置（尺寸保持不变）");
    radio1.value = true;  // 默认选中模式一

    // 分隔与说明
    panel.add("statictext", undefined, "─────────────────────────────");
    panel.add("statictext", undefined, "模式一：图层A和B互换位置，同时互换宽高尺寸。");
    panel.add("statictext", undefined, "模式二：图层A和B仅互换位置，各自保持原有尺寸。");

    // 按钮组
    var btnGroup = dlg.add("group");
    btnGroup.orientation = "row";
    btnGroup.alignment = "center";
    btnGroup.spacing = 10;

    var okBtn = btnGroup.add("button", undefined, "确定");
    var cancelBtn = btnGroup.add("button", undefined, "取消");
    okBtn.preferredSize.width = 80;
    cancelBtn.preferredSize.width = 80;

    // 显示对话框，返回用户选择
    if (dlg.show() === 1) {
        return radio1.value ? 1 : 2;
    }
    return null;  // 用户取消
}

// ============================================
// 主函数入口
// ============================================

function main() {
    // 检查是否有打开的文档
    if (app.documents.length === 0) {
        alert("请先打开一个 Photoshop 文档！");
        return;
    }

    var doc = app.activeDocument;

    // 保存原始标尺单位，确保所有计算基于像素
    var originalRulerUnits = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;

    try {
        // 获取选中的图层ID列表
        var selectedIDs = getSelectedLayerIDs();

        // 检查是否恰好选中了两个图层
        if (selectedIDs.length !== 2) {
            alert("请恰好选中两个图层！\n\n当前选中图层数量：" + selectedIDs.length +
                  "\n\n提示：请在【图层面板】中按住 Ctrl/Cmd 键点击，选中两个图层后重试。");
            return;
        }

        // 根据ID查找图层对象
        var layerA = findLayerByID(doc, selectedIDs[0]);
        var layerB = findLayerByID(doc, selectedIDs[1]);

        if (!layerA || !layerB) {
            alert("错误：无法定位选中的图层！\n请确保图层未被锁定或隐藏。");
            return;
        }

        // 检查背景图层（背景图层不支持交换操作）
        if (layerA.isBackgroundLayer || layerB.isBackgroundLayer) {
            alert("不支持对背景图层进行交换操作！\n请先将背景图层转换为普通图层（双击背景图层解锁）。");
            return;
        }

        // 弹出模式选择对话框
        var mode = showModeDialog();
        if (mode === null) {
            return;  // 用户取消操作
        }

        // 执行交换操作
        performSwap(layerA, layerB, mode);

    } catch (e) {
        alert("脚本执行出错：\n\n" + e.toString() + "\n\n行号：" + e.line);
    } finally {
        // 恢复原始标尺单位
        app.preferences.rulerUnits = originalRulerUnits;
    }
}

// 启动脚本
main();