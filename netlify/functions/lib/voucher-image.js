"use strict";

var fs = require("fs");
var http = require("http");
var path = require("path");

var WIDTH = 2048;
var HEIGHT = Math.round((WIDTH * 728) / 1024);
var CSS_WIDTH = 720;
var CSS_HEIGHT = (CSS_WIDTH * 728) / 1024;
var SCALE = WIDTH / CSS_WIDTH;
var FONT_WEIGHTS = [400, 500, 600, 700, 800];

function findFile(parts) {
  var candidates = [
    path.join.apply(path, [process.cwd()].concat(parts)),
    path.join.apply(path, [__dirname].concat(parts)),
    path.join.apply(path, [__dirname, "..", ".."].concat(parts)),
    path.join.apply(path, [__dirname, "..", "..", ".."].concat(parts)),
  ];
  for (var i = 0; i < candidates.length; i += 1) {
    if (fs.existsSync(candidates[i])) return candidates[i];
  }
  throw new Error("חסר קובץ לכרטיס השובר");
}

function fontFace(family, file, weight) {
  return (
    '@font-face{font-family:"' +
    family +
    '";src:url("/fonts/' +
    file +
    '") format("truetype");font-weight:' +
    weight +
    ";font-style:normal;font-display:block;}"
  );
}

function captureHtml(voucher) {
  var faces = FONT_WEIGHTS.map(function (weight) {
    return fontFace("Heebo", "Heebo-" + weight + ".ttf", weight) + fontFace("Montserrat", "Montserrat-" + weight + ".ttf", weight);
  }).join("");
  faces += fontFace("Suez One", "SuezOne-Regular.ttf", 400);
  faces +=
    '@font-face{font-family:"Noto Color Emoji";src:url("/fonts/NotoColorEmoji.ttf") format("truetype");font-weight:400;font-style:normal;font-display:block;}';
  return (
    "<!DOCTYPE html><html lang=\"he\" dir=\"rtl\"><head><meta charset=\"utf-8\">" +
    "<style>" +
    faces +
    "html{line-height:1.5;-webkit-text-size-adjust:100%;}" +
    "*,::before,::after{box-sizing:border-box;border-width:0;border-style:solid;}" +
    "body{margin:0;line-height:inherit;}" +
    "h1,p{margin:0;font-size:inherit;font-weight:inherit;}" +
    "img,svg{display:block;vertical-align:middle;}" +
    "img{max-width:100%;height:auto;}" +
    "</style>" +
    '<link rel="stylesheet" href="/css/voucher.css">' +
    "<style>" +
    "html,body{margin:0;padding:0;width:" +
    CSS_WIDTH +
    "px;height:" +
    CSS_HEIGHT +
    "px;background:transparent;overflow:hidden;}" +
    ".voucher-card{width:" +
    CSS_WIDTH +
    "px;height:" +
    CSS_HEIGHT +
    "px;border-radius:18px;box-shadow:none;}" +
    "</style>" +
    "</head><body>" +
    '<script src="/js/voucher-card.js"></script>' +
    "<script>document.body.innerHTML=window.ShimriVoucher.renderVoucherCard(" +
    JSON.stringify(voucher || {}) +
    ");</script>" +
    "</body></html>"
  );
}

function assetMap() {
  var files = {
    "/css/voucher.css": { file: findFile(["css", "voucher.css"]), type: "text/css; charset=utf-8" },
    "/js/voucher-card.js": { file: findFile(["js", "voucher-card.js"]), type: "application/javascript; charset=utf-8" },
    "/assets/images/voucher-bg.jpg": { file: findFile(["assets", "images", "voucher-bg.jpg"]), type: "image/jpeg" },
    "/assets/images/ShimriTouch.svg": { file: findFile(["assets", "images", "ShimriTouch.svg"]), type: "image/svg+xml" },
    "/fonts/SuezOne-Regular.ttf": {
      file: findFile(["netlify", "functions", "fonts", "SuezOne-Regular.ttf"]),
      type: "font/ttf",
    },
    "/fonts/NotoColorEmoji.ttf": {
      file: findFile(["netlify", "functions", "fonts", "NotoColorEmoji.ttf"]),
      type: "font/ttf",
    },
  };
  FONT_WEIGHTS.forEach(function (weight) {
    files["/fonts/Heebo-" + weight + ".ttf"] = {
      file: findFile(["netlify", "functions", "fonts", "Heebo-" + weight + ".ttf"]),
      type: "font/ttf",
    };
    files["/fonts/Montserrat-" + weight + ".ttf"] = {
      file: findFile(["netlify", "functions", "fonts", "Montserrat-" + weight + ".ttf"]),
      type: "font/ttf",
    };
  });
  return files;
}

function startAssetServer(html) {
  var files = assetMap();
  var server = http.createServer(function (req, res) {
    var url = decodeURIComponent(String(req.url || "/").split("?")[0]);
    if (url === "/" || url === "/card.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(html);
      return;
    }
    var asset = files[url];
    if (!asset) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": asset.type, "Cache-Control": "no-store" });
    fs.createReadStream(asset.file).pipe(res);
  });
  return new Promise(function (resolve, reject) {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", function () {
      resolve(server);
    });
  });
}

function closeServer(server) {
  return new Promise(function (resolve) {
    if (!server) {
      resolve();
      return;
    }
    server.close(function () {
      resolve();
    });
  });
}

function localBrowserPath() {
  var candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (var i = 0; i < candidates.length; i += 1) {
    if (candidates[i] && fs.existsSync(candidates[i])) return candidates[i];
  }
  return "";
}

function isServerlessRuntime() {
  return Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT);
}

async function launchBrowser() {
  var puppeteerModule = await import("puppeteer-core");
  var puppeteer = puppeteerModule.default || puppeteerModule;
  if (isServerlessRuntime()) {
    var chromiumModule = await import("@sparticuz/chromium");
    var chromium = chromiumModule.default || chromiumModule;
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: { width: CSS_WIDTH, height: Math.ceil(CSS_HEIGHT), deviceScaleFactor: SCALE },
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }
  var executablePath = localBrowserPath();
  if (!executablePath) throw new Error("לא נמצא דפדפן לצילום השובר");
  return puppeteer.launch({
    args: ["--no-sandbox", "--font-render-hinting=none"],
    defaultViewport: { width: CSS_WIDTH, height: Math.ceil(CSS_HEIGHT), deviceScaleFactor: SCALE },
    executablePath: executablePath,
    headless: true,
  });
}

async function prepareCard(page) {
  await page.evaluate(async function () {
    var images = Array.prototype.slice.call(document.images);
    await Promise.all(
      images.map(function (img) {
        if (img.decode) return img.decode().catch(function () {});
        return Promise.resolve();
      })
    );
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    var card = document.querySelector(".voucher-card");
    window.ShimriVoucher.fitVoucherCard(card);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(resolve);
      });
    });
    window.ShimriVoucher.fitVoucherCard(card);
  });
}

async function withCardPage(voucher, worker) {
  var server;
  var browser;
  try {
    server = await startAssetServer(captureHtml(voucher));
    var address = server.address();
    browser = await launchBrowser();
    var page = await browser.newPage();
    page.setDefaultTimeout(30000);
    await page.setViewport({ width: CSS_WIDTH, height: Math.ceil(CSS_HEIGHT), deviceScaleFactor: SCALE });
    await page.goto("http://127.0.0.1:" + address.port + "/card.html", { waitUntil: "networkidle0" });
    await prepareCard(page);
    return await worker(page);
  } finally {
    if (browser) await browser.close().catch(function () {});
    await closeServer(server);
  }
}

async function inspectVoucherCard(voucher) {
  return withCardPage(voucher, function (page) {
    return page.evaluate(function () {
      var card = document.querySelector(".voucher-card");
      var message = document.querySelector(".voucher-message");
      var recipient = document.querySelector(".voucher-recipient");
      var inner = document.querySelector(".voucher-inner");
      return {
        width: card.getBoundingClientRect().width,
        height: card.getBoundingClientRect().height,
        radius: getComputedStyle(card).borderRadius,
        background: getComputedStyle(card).backgroundImage,
        fitScale: card.style.getPropertyValue("--fit-scale"),
        fitUp: card.style.getPropertyValue("--fit-up"),
        fitDown: card.style.getPropertyValue("--fit-down"),
        message: message ? message.innerText : "",
        messageHeight: message ? message.getBoundingClientRect().height : 0,
        contactBottom: document.querySelector(".voucher-contact").getBoundingClientRect().bottom,
        footTop: document.querySelector(".voucher-foot").getBoundingClientRect().top,
        recipientSize: recipient ? getComputedStyle(recipient).fontSize : "",
        messageSize: message ? getComputedStyle(message).fontSize : "",
        messageLine: message ? getComputedStyle(message).lineHeight : "",
        fontFamily: inner ? getComputedStyle(inner).fontFamily : "",
        fontsReady: document.fonts.status,
        heebo: document.fonts.check('16px "Heebo"'),
        montserrat: document.fonts.check('16px "Montserrat"'),
        suez: document.fonts.check('16px "Suez One"'),
        emoji: document.fonts.check('16px "Noto Color Emoji"'),
      };
    });
  });
}

async function renderVoucherPng(voucher) {
  return withCardPage(voucher, async function (page) {
    var card = await page.$(".voucher-card");
    if (!card) throw new Error("כרטיס השובר לא נטען");
    var png = await page.screenshot({
      type: "png",
      omitBackground: true,
      clip: { x: 0, y: 0, width: CSS_WIDTH, height: CSS_HEIGHT },
    });
    return Buffer.from(png);
  });
}

module.exports = {
  renderVoucherPng: renderVoucherPng,
  inspectVoucherCard: inspectVoucherCard,
  WIDTH: WIDTH,
  HEIGHT: HEIGHT,
};
