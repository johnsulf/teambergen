"use client";

import * as React from "react";
import { MAX_QUANTITY } from "@/data/shop";
import type { CartLine } from "./types";

/**
 * Handlekurven ligger i localStorage og inneholder bare id-er og antall.
 * Navn, pris og lager hentes alltid fra databasen.
 */
const CART_KEY = "tb-handlekurv";
const LAST_ORDER_KEY = "tb-siste-ordre";
const EMPTY: CartLine[] = [];

let lines: CartLine[] | null = null;
const listeners = new Set<() => void>();

function isCartLine(value: unknown): value is CartLine {
  const line = value as CartLine | null;
  return (
    typeof line === "object" &&
    line !== null &&
    typeof line.productId === "string" &&
    (line.variantId === null || typeof line.variantId === "string") &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0
  );
}

function read(): CartLine[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(CART_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter(isCartLine) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): CartLine[] {
  lines ??= read();
  return lines;
}

function write(next: CartLine[]) {
  lines = next;
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(next));
  } catch {
    // localStorage kan være blokkert. Kurven lever da til siden lastes på nytt.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // Holder kurven lik på tvers av faner.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== CART_KEY) return;
    lines = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Returnerer null under serverrendering, før kurven er lest. */
export function useCart(): CartLine[] | null {
  return React.useSyncExternalStore<CartLine[] | null>(subscribe, getSnapshot, () => null);
}

const sameLine = (a: Omit<CartLine, "quantity">, b: Omit<CartLine, "quantity">) =>
  a.productId === b.productId && a.variantId === b.variantId;

export function addToCart(line: CartLine) {
  const current = getSnapshot();
  const existing = current.find((item) => sameLine(item, line));
  if (existing) {
    setQuantity(line, existing.quantity + line.quantity);
    return;
  }
  write([...current, { ...line, quantity: Math.min(line.quantity, MAX_QUANTITY) }]);
}

export function setQuantity(line: Omit<CartLine, "quantity">, quantity: number) {
  const next = Math.min(Math.max(quantity, 1), MAX_QUANTITY);
  write(
    getSnapshot().map((item) => (sameLine(item, line) ? { ...item, quantity: next } : item)),
  );
}

export function removeFromCart(line: Omit<CartLine, "quantity">) {
  write(getSnapshot().filter((item) => !sameLine(item, line)));
}

/** Tømmer kurven én gang per ordre, så en ny kurv overlever at takkesiden åpnes igjen. */
export function clearCartForOrder(orderId: string) {
  try {
    if (window.localStorage.getItem(LAST_ORDER_KEY) === orderId) return;
    window.localStorage.setItem(LAST_ORDER_KEY, orderId);
  } catch {
    // ignorer
  }
  write(EMPTY);
}
