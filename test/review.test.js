import assert from "node:assert/strict";
import test from "node:test";
import { mergeCloset } from "../js/merge.js";
import {
  acceptWishlistItem,
  lisbonTimestamp,
  normalizeCloset,
  normalizeItem,
  rejectWishlistItem,
  reviewCardFields,
  reviewDeck,
  undoWishlistDecision,
  upsertItem,
} from "../js/model.js";

const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

function piece(id, extra = {}) {
  return normalizeItem({
    id,
    name: extra.name || id,
    status: extra.status || "wishlist",
    brand: extra.brand,
    size: extra.size,
    image: extra.image === undefined ? `images/${id}.webp` : extra.image,
    care: {
      brand: extra.careBrand === undefined ? "Studio" : extra.careBrand,
      size: extra.careSize === undefined ? "M" : extra.careSize,
      notes: extra.notes === undefined ? "A warm layer for wet days." : extra.notes,
    },
    meta: {
      priceEur: extra.priceEur === undefined ? 29.95 : extra.priceEur,
      productUrl: extra.productUrl === undefined ? "https://example.com/piece" : extra.productUrl,
      favorite: extra.favorite ?? true,
      createdAt: "2026-12-01T10:00:00+00:00",
      updatedAt: extra.updatedAt || "2026-12-01T10:00:00+00:00",
      ...(extra.decision === undefined ? {} : { wishlistDecision: extra.decision }),
      ...(extra.meta || {}),
    },
    updatedAt: extra.itemUpdatedAt || "2026-12-01T10:00:00+00:00",
  });
}

function closet(items) {
  return normalizeCloset({ app: "closet", version: 1, items, outfits: [], wearLog: [] });
}

test("the review deck keeps unreviewed wishlist pieces and treats absent or null as open", () => {
  const items = [
    piece("open-absent"),
    piece("open-null", { decision: null }),
    piece("kept", { decision: "accepted" }),
    piece("dropped", { status: "archived", decision: "rejected" }),
    piece("owned", { status: "owned" }),
    piece("ordered", { status: "ordered" }),
  ];
  assert.deepEqual(reviewDeck(items).map((item) => item.id), ["open-absent", "open-null"]);
});

test("card fields prefer care brand and size, then item fallbacks, and hide unsafe links", () => {
  const full = reviewCardFields(piece("coat", {
    careBrand: "Atelier",
    brand: "Fallback",
    careSize: "S",
    size: "M",
  }));
  assert.equal(full.brand, "Atelier");
  assert.equal(full.size, "S");
  assert.equal(full.priceEur, 29.95);
  assert.equal(full.reason, "A warm layer for wet days.");
  assert.equal(full.productUrl, "https://example.com/piece");

  const fallback = reviewCardFields(piece("plain", {
    careBrand: null,
    brand: "House",
    careSize: "",
    size: "42",
    notes: "",
    priceEur: null,
    productUrl: "javascript:alert(1)",
    image: null,
  }));
  assert.equal(fallback.brand, "House");
  assert.equal(fallback.size, "42");
  assert.equal(fallback.reason, "");
  assert.equal(fallback.priceEur, null);
  assert.equal(fallback.productUrl, "");
  assert.equal(fallback.image, null);
});

test("accept keeps wishlist status, reject archives, and neither touches favorite", () => {
  const now = "2026-12-27T14:30:00+00:00";
  const start = closet([piece("coat"), piece("boots")]);
  const accepted = acceptWishlistItem(start, "coat", now);
  const kept = accepted.items.find((item) => item.id === "coat");
  assert.equal(kept.status, "wishlist");
  assert.equal(kept.meta.wishlistDecision, "accepted");
  assert.equal(kept.meta.favorite, true);
  assert.equal(kept.meta.updatedAt, now);
  assert.equal(kept.updatedAt, now);
  assert.equal(accepted.updatedAt, now);
  assert.deepEqual(reviewDeck(accepted.items).map((item) => item.id), ["boots"]);

  const rejected = rejectWishlistItem(accepted, "boots", now);
  const dropped = rejected.items.find((item) => item.id === "boots");
  assert.equal(dropped.status, "archived");
  assert.equal(dropped.meta.wishlistDecision, "rejected");
  assert.equal(dropped.meta.favorite, true);
  assert.equal(dropped.meta.updatedAt, now);
  assert.equal(reviewDeck(rejected.items).length, 0);
  assert.equal(rejected.items.length, 2);
});

test("undo restores the previous status and sets wishlistDecision to null", () => {
  const decidedAt = "2026-12-27T14:30:00+00:00";
  const undoAt = "2026-12-27T14:31:00+00:00";
  const rejected = rejectWishlistItem(closet([piece("coat")]), "coat", decidedAt);
  const restored = undoWishlistDecision(rejected, "coat", "wishlist", undoAt);
  const item = restored.items[0];
  assert.equal(item.status, "wishlist");
  assert.equal(item.meta.wishlistDecision, null);
  assert.equal("wishlistDecision" in item.meta, true);
  assert.equal(item.meta.favorite, true);
  assert.equal(item.meta.updatedAt, undoAt);
  assert.equal(item.updatedAt, undoAt);
  assert.deepEqual(reviewDeck(restored.items).map((row) => row.id), ["coat"]);
});

test("accept, reject, and undo stamp Lisbon-offset timestamps", () => {
  const now = lisbonTimestamp(new Date("2026-12-27T14:30:00Z"));
  assert.match(now, STAMP);
  const accepted = acceptWishlistItem(closet([piece("coat")]), "coat", now);
  assert.equal(accepted.items[0].meta.updatedAt, now);
  const rejected = rejectWishlistItem(closet([piece("boots")]), "boots", now);
  assert.equal(rejected.items[0].meta.updatedAt, now);
  const undone = undoWishlistDecision(rejected, "boots", "wishlist", now);
  assert.equal(undone.items[0].meta.updatedAt, now);
});

test("normalization and editing keep wishlistDecision, including null", () => {
  const accepted = normalizeItem({
    id: "coat",
    name: "Coat",
    status: "wishlist",
    meta: { wishlistDecision: "accepted", favorite: true, extra: "keep" },
  });
  assert.equal(accepted.meta.wishlistDecision, "accepted");
  assert.equal(accepted.meta.extra, "keep");

  const cleared = normalizeItem({
    id: "coat",
    name: "Coat",
    status: "wishlist",
    meta: { wishlistDecision: null, favorite: true },
  });
  assert.equal(cleared.meta.wishlistDecision, null);
  assert.equal("wishlistDecision" in cleared.meta, true);

  const edited = upsertItem(closet([piece("coat", { decision: null })]), {
    ...piece("coat", { decision: null }),
    name: "Studio coat",
  }, "2026-12-27T15:00:00+00:00");
  assert.equal(edited.items[0].name, "Studio coat");
  assert.equal(edited.items[0].meta.wishlistDecision, null);
  assert.equal(edited.items[0].meta.favorite, true);

  const kept = upsertItem(closet([piece("coat", { decision: "accepted" })]), {
    ...piece("coat", { decision: "accepted" }),
    name: "Renamed coat",
  }, "2026-12-27T15:01:00+00:00");
  assert.equal(kept.items[0].meta.wishlistDecision, "accepted");
});

test("undoing a saved decision survives a merge with the older decided copy", () => {
  const decided = piece("coat", {
    decision: "accepted",
    updatedAt: "2026-12-27T14:00:00+00:00",
    meta: { writer: "phone" },
  });
  const undone = undoWishlistDecision(
    closet([decided]),
    "coat",
    "wishlist",
    "2026-12-27T14:05:00+00:00"
  ).items[0];
  const merged = mergeCloset(null, { items: [undone] }, { items: [decided] });
  assert.equal(merged.items[0].meta.wishlistDecision, null);
  assert.equal(merged.items[0].status, "wishlist");
  assert.equal(merged.items[0].meta.writer, "phone");
  assert.equal(merged.items[0].meta.favorite, true);
  assert.deepEqual(reviewDeck(merged.items.map(normalizeItem)).map((item) => item.id), ["coat"]);

  const staleUndo = mergeCloset(null, { items: [decided] }, { items: [undone] });
  assert.equal(staleUndo.items[0].meta.wishlistDecision, null);
});

test("a newer remote wishlist piece joins the local deck", () => {
  const local = closet([piece("coat", { decision: "accepted" })]);
  const remote = closet([
    piece("coat", { decision: "accepted", updatedAt: "2026-12-01T10:00:00+00:00" }),
    piece("scarf", { updatedAt: "2026-12-27T16:00:00+00:00" }),
  ]);
  const merged = normalizeCloset(mergeCloset(null, local, remote));
  assert.deepEqual(reviewDeck(merged.items).map((item) => item.id), ["scarf"]);
});
