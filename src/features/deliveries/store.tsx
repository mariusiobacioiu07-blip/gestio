"use client";

import { createContext, useContext, useEffect, useMemo, useReducer } from "react";
import { defaultConfig, type DeliveryConfig } from "./config";
import { applyOperation, nowIso, uid } from "./logic";
import { loadData } from "./service";
import type { Data, Operation } from "./types";

type State = {
  server: Data;
  /** Copia que conserva el móvil mientras no tiene conexión. */
  snapshot: Data | null;
  online: boolean;
  failNext: boolean;
  outbox: Operation[];
  synced: number;
  config: DeliveryConfig;
};

type DistributiveOmit<T, K extends keyof Operation> = T extends unknown ? Omit<T, K> : never;
export type NewOperation = DistributiveOmit<Operation, "id" | "status">;

type Action =
  | { type: "enqueue"; op: Operation }
  | { type: "status"; id: string; status: Operation["status"] }
  | { type: "sent"; id: string }
  | { type: "online"; online: boolean }
  | { type: "failNext"; value: boolean }
  | { type: "office"; change: (data: Data) => Data }
  | { type: "config"; config: DeliveryConfig }
  | { type: "reset" };

const initial = (today: string): State => ({
  server: loadData(today), snapshot: null, online: true, failNext: false, outbox: [], synced: 0, config: structuredClone(defaultConfig),
});

const setStatus = (outbox: Operation[], id: string, status: Operation["status"]) => outbox.map((op) => (op.id === id ? { ...op, status } : op));

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "enqueue":
      return { ...state, outbox: [...state.outbox, action.op] };
    case "status":
      return { ...state, outbox: setStatus(state.outbox, action.id, action.status) };
    case "sent": {
      const op = state.outbox.find((o) => o.id === action.id);
      if (!op) return state;
      // La empresa no recibe nada sin conexión ni cuando el envío falla.
      if (!state.online) return { ...state, outbox: setStatus(state.outbox, op.id, "guardada") };
      if (state.failNext) return { ...state, failNext: false, outbox: setStatus(state.outbox, op.id, "error") };
      return {
        ...state,
        server: applyOperation(state.server, state.config, op, true, nowIso(state.server.today)),
        outbox: state.outbox.filter((o) => o.id !== op.id),
        synced: state.synced + 1,
      };
    }
    case "online":
      return { ...state, online: action.online, snapshot: action.online ? null : (state.snapshot ?? state.server) };
    case "failNext":
      return { ...state, failNext: action.value };
    case "office":
      return { ...state, server: action.change(state.server) };
    case "config":
      return { ...state, config: action.config };
    case "reset":
      return initial(state.server.today);
  }
}

function useStore(today: string) {
  const [state, dispatch] = useReducer(reducer, today, initial);
  const sending = state.outbox.find((op) => op.status === "enviando")?.id;
  const waiting = state.outbox.find((op) => op.status === "guardada")?.id;

  useEffect(() => {
    if (state.online && !sending && waiting) dispatch({ type: "status", id: waiting, status: "enviando" });
  }, [state.online, sending, waiting]);

  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => dispatch({ type: "sent", id: sending }), 900);
    return () => clearTimeout(timer);
  }, [sending]);

  // Lo que ve el móvil: lo último recibido más lo que él mismo ha registrado.
  const device = useMemo(
    () => state.outbox.reduce((data, op) => applyOperation(data, state.config, op, false, nowIso(data.today)), state.snapshot ?? state.server),
    [state.server, state.snapshot, state.outbox, state.config],
  );

  return useMemo(
    () => ({
      ...state,
      device,
      enqueue: (op: NewOperation) => dispatch({ type: "enqueue", op: { ...op, id: uid("op"), status: "guardada" } as Operation }),
      retry: (id: string) => dispatch({ type: "status", id, status: "guardada" }),
      setOnline: (online: boolean) => dispatch({ type: "online", online }),
      setFailNext: (value: boolean) => dispatch({ type: "failNext", value }),
      office: (change: (data: Data) => Data) => dispatch({ type: "office", change }),
      setConfig: (config: DeliveryConfig) => dispatch({ type: "config", config }),
      reset: () => dispatch({ type: "reset" }),
    }),
    [state, device],
  );
}

const Context = createContext<ReturnType<typeof useStore> | null>(null);

export function DeliveriesProvider({ today, children }: { today: string; children: React.ReactNode }) {
  return <Context.Provider value={useStore(today)}>{children}</Context.Provider>;
}

export function useDeliveries() {
  const store = useContext(Context);
  if (!store) throw new Error("useDeliveries requiere <DeliveriesProvider>");
  return store;
}
