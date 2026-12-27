"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var image = require("../netlify/functions/lib/voucher-image");

function sample(overrides) {
  return Object.assign(
    {
      recipient_name: "ספיר",
      message: "ברכה",
      duration: 60,
      sender_name: "לולו",
      voucher_code: "400131",
      expiry_date: "01/10/2027",
      status: "active",
    },
    overrides || {}
  );
}

test("voucher image is a png of the card", async function () {
  var png = await image.renderVoucherPng(sample());
  assert.equal(png.slice(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), image.WIDTH);
  assert.equal(png.readUInt32BE(20), image.HEIGHT);
  assert.ok(png.length > 1000);
  assert.equal(png[25], 6);
});

test("the card loads the preview fonts and color emoji", async function () {
  var card = await image.inspectVoucherCard(
    sample({
      recipient_name: "לזיוה היקרה שלנו 🌷✨",
      message: "שתמיד תקבלי בחזרה את כל הטוב שאת מעניקה לאחרים 🙏 אמן",
      sender_name: "אוהבות קרן, עדן ועיינה ❤️😍🎂🧁🎊",
      voucher_code: "400136",
    })
  );
  assert.equal(card.fontsReady, "loaded");
  assert.equal(card.heebo, true);
  assert.equal(card.montserrat, true);
  assert.equal(card.suez, true);
  assert.equal(card.emoji, true);
  assert.match(card.fontFamily, /Noto Color Emoji/);
  assert.equal(Math.round(card.width), 720);
  assert.equal(card.radius, "18px");
  assert.match(card.background, /voucher-bg\.jpg/);
});

test("a long greeting shrinks like the on-screen card", async function () {
  var shortCard = await image.inspectVoucherCard(sample());
  var longCard = await image.inspectVoucherCard(
    sample({
      recipient_name: "נועה",
      message: "מאחלת לך שקט, נשימה עמוקה ושעה שכולה שלך. שתצאי מהטיפול רגועה, קלה ושמחה.",
      duration: 90,
      sender_name: "אמא",
      voucher_code: "400132",
      expiry_date: "15/11/2027",
    })
  );
  assert.ok(parseFloat(longCard.recipientSize) <= parseFloat(shortCard.recipientSize));
});

test("greeting line breaks stay on their own lines", async function () {
  var card = await image.inspectVoucherCard(
    sample({
      recipient_name: "לבתיש שלנו",
      message: "שורה אחת\nשורה שניה\nשורה שלישית",
      sender_name: "שני",
      voucher_code: "400133",
      expiry_date: "14/10/2027",
    })
  );
  assert.equal(card.message, "שורה אחת\nשורה שניה\nשורה שלישית");
});
