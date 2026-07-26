// ==UserScript==
// @name         银狐病毒网址拦截
// @namespace    https://github.com/security/silverfox-blocker
// @version      1.0.0
// @description  自动拦截银狐病毒常见伪装域名（.cn.com / .com.cn 等），保护浏览安全
// @author       Security
// @match        *://*/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    // ========== 配置区 ==========

    // 已知银狐病毒域名列表（持续更新）
    const KNOWN_DOMAINS = [
        // 银狐常用伪装域名示例，用户可按需增删
        'update-flash.cn.com',
        'flash-player.cn.com',
        'adobe-update.cn.com',
        'system-patch.cn.com',
        'driver-boost.cn.com',
        'win-update.cn.com',
        'security-cert.cn.com',
        'dns-cache.cn.com',
        'chrome-plugin.cn.com',
        'edge-addon.cn.com',
        'office-tool.cn.com',
        'wps-update.cn.com',
        'qq-update.cn.com',
        'wechat-patch.cn.com',
        'net-framework.cn.com',
        'directx-fix.cn.com',
        'java-runtime.cn.com',
        'browser-update.cn.com',
        'cert-verify.cn.com',
        'ssl-check.cn.com',
    ];

    // 可疑域名模式（正则）
    const SUSPICIOUS_PATTERNS = [
        // .cn.com 结构（银狐最爱）
        /\.cn\.com$/i,
        // .com.cn 后接其他后缀
        /\.com\.cn\.(com|net|org|cn)$/i,
        // 多层后缀混搭
        /\.(cn|com|net|org)\.(cn|com|net|org)\.(cn|com|net|org)$/i,
        // 常见软件名伪装
        /(flash|adobe|java|update|patch|fix|security|cert|driver|boost|dns)\w*\.(cn|top|xyz|icu|club|work|wang|site|online|fun|lol|rest|cfd|gdn|hair|cf|ga|ml|tk|gq)\.(com|cn|net)/i,
        // 三级域名过短（如 a.b.com）
        /^[a-z0-9]{1,3}\.[a-z0-9]{1,4}\.(com|cn|net|org)$/i,
    ];

    // 拦截页面显示内容
    const BLOCK_HTML = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>安全警告 - 银狐病毒拦截</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
    background: #0f172a;
    color: #e2e8f0;
    display: flex; justify-content: center; align-items: center;
    min-height: 100vh; padding: 20px;
  }
  .card {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 16px;
    padding: 48px 40px;
    max-width: 560px;
    width: 100%;
    text-align: center;
    box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);
  }
  .icon {
    width: 72px; height: 72px;
    margin: 0 auto 24px;
    background: #dc2626;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 36px;
  }
  h1 { font-size: 24px; margin-bottom: 12px; color: #f87171; }
  .risk { font-size: 14px; color: #94a3b8; margin-bottom: 32px; line-height: 1.6; }
  .info { background: #0f172a; border-radius: 10px; padding: 20px; margin-bottom: 28px; text-align: left; }
  .info-label { font-size: 12px; color: #64748b; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
  .info-value { font-size: 14px; color: #e2e8f0; word-break: break-all; font-family: "SF Mono", "Fira Code", monospace; }
  .info-value + .info-label { margin-top: 16px; }
  .tips { font-size: 13px; color: #94a3b8; line-height: 1.8; }
  .tips strong { color: #fbbf24; }
  .btn {
    display: inline-block; margin-top: 24px;
    padding: 10px 28px; border-radius: 8px;
    background: #1e40af; color: #fff; font-size: 14px;
    text-decoration: none; cursor: pointer;
    transition: background 0.2s;
  }
  .btn:hover { background: #2563eb; }
  /* 暗色模式滚动条 */
  ::-webkit-scrollbar { width: 6px; }
  ::-webkit-scrollbar-track { background: #0f172a; }
  ::-webkit-scrollbar-thumb { background: #475569; border-radius: 3px; }
</style>
</head>
<body>
<div class="card">
  <div class="icon">&#9888;</div>
  <h1>检测到银狐病毒风险</h1>
  <p class="risk">
    您正在访问的网站被识别为<strong>银狐木马病毒</strong>的常用伪装域名。<br>
    银狐病毒常伪装成软件更新、Flash 播放器、安全证书等诱导下载，<br>窃取账号密码、浏览器数据和个人隐私。
  </p>
  <div class="info">
    <div class="info-label">拦截域名</div>
    <div class="info-value" id="blocked-domain">--</div>
    <div class="info-label">拦截原因</div>
    <div class="info-value" id="blocked-reason">--</div>
  </div>
  <p class="tips">
    <strong>保护建议：</strong><br>
    1. 不要从该网站下载任何文件<br>
    2. 只从官方网站下载软件（如 adobe.com、microsoft.com）<br>
    3. 杀毒软件及时更新病毒库<br>
    4. 谨慎打开来历不明的链接
  </p>
  <a class="btn" href="about:blank" onclick="window.close();return false">关闭此页面</a>
</div>
<script>
  document.getElementById('blocked-domain').textContent = '__DOMAIN__';
  document.getElementById('blocked-reason').textContent = '__REASON__';
</script>
</body>
</html>`;

    // ========== 核心逻辑 ==========

    function getHostname() {
        return window.location.hostname.toLowerCase();
    }

    function getFullDomain() {
        return window.location.host.toLowerCase();
    }

    /**
     * 检查是否命中已知域名列表
     */
    function checkKnownDomain(hostname) {
        // 完全匹配
        if (KNOWN_DOMAINS.includes(hostname)) return true;
        // 子域名匹配（如 xxx.update-flash.cn.com）
        return KNOWN_DOMAINS.some(d => hostname.endsWith('.' + d));
    }

    /**
     * 检查是否匹配可疑域名模式
     */
    function checkSuspiciousPattern(hostname) {
        for (const pattern of SUSPICIOUS_PATTERNS) {
            if (pattern.test(hostname)) return pattern;
        }
        return null;
    }

    /**
     * 判断是否为银狐病毒域名
     */
    function detectSilverFox(hostname) {
        // 白名单：排除常见合法域名
        const WHITELIST = [
            'localhost', '127.0.0.1', '::1',
            '.gov.cn', '.edu.cn', '.ac.cn',
            '.mil.cn',
            'baidu.com', 'qq.com', 'weixin.qq.com',
            'taobao.com', 'tmall.com', 'jd.com',
            'sina.com.cn', 'sohu.com', '163.com', '126.com',
            'zhihu.com', 'bilibili.com', 'douyin.com',
            'alipay.com', 'wechat.com',
            'microsoft.com', 'google.com', 'apple.com',
            'github.com', 'stackoverflow.com',
            'csdn.net', 'juejin.cn', 'segmentfault.com',
            'cnblogs.com', 'oschina.net',
            'gitee.com', 'coding.net',
            'cloud.tencent.com', 'aliyun.com',
            'huawei.com', 'xiaomi.com', 'oppo.com', 'vivo.com',
            'bytedance.com', 'meituan.com', 'didiglobal.com',
            'pinduoduo.com', 'netease.com',
        ];

        for (const w of WHITELIST) {
            if (hostname === w || hostname.endsWith(w)) return null;
        }

        // 1. 检查已知域名
        if (checkKnownDomain(hostname)) {
            return { type: 'known', reason: '该域名在银狐病毒已知域名列表中' };
        }

        // 2. 检查可疑模式
        const matchedPattern = checkSuspiciousPattern(hostname);
        if (matchedPattern) {
            return {
                type: 'suspicious',
                reason: '该域名匹配银狐病毒常用伪装模式：' + matchedPattern.toString(),
                pattern: matchedPattern.toString(),
            };
        }

        return null;
    }

    // ========== 执行拦截 ==========

    const hostname = getHostname();
    const result = detectSilverFox(hostname);

    if (result) {
        // 阻止原页面加载
        window.stop();
        document.documentElement.innerHTML = '';

        // 替换为拦截页面
        const html = BLOCK_HTML
            .replace('__DOMAIN__', getFullDomain())
            .replace('__REASON__', result.reason);

        document.open();
        document.write(html);
        document.close();

        // 记录到控制台
        console.warn(
            '%c[银狐病毒拦截] %c已拦截 %c' + getFullDomain() + '%c - ' + result.reason,
            'color:#f87171;font-weight:bold',
            'color:#e2e8f0',
            'color:#fbbf24;font-weight:bold',
            'color:#94a3b8'
        );
    }
})();