"use client";

import { createContext, useContext, useEffect, useMemo, useReducer } from "react";
import { defaultConfig, type DeliveryConfig } from "./config";
import { applyOperation, duplicateNotice, nowIso, uid } from "./logic";
import { deliverSends, loadData } from "./service";
import type { Data, Operation } from "./types";

/** Dos móviles independientes: cada uno con su conexión, su copia y su cola de envío. */
export type DeviceId = "a" | "b";
type Device = {
  /** Copia que conserva el móvil mientras no tiene conexión. */
  snapshot: Data | null;
  online: boolean;
  failNext: boolean;
  outbox: Operation[];
  synced: number;
  notice?: string;
};
type State = {
  server: Data;
  devices: Record<DeviceId, Device>;
  config: DeliveryConfig;
  failSend: boolean;
  /** Ya se ha hecho algo: cambiar la configuración no debe rehacer los datos de ejemplo. */
  touched: boolean;
};

type DistributiveOmit<T, K extends keyof Operation> = T extends unknown ? Omit<T, K> : never;
export type NewOperation = DistributiveOmit<Operation, "id" | "status">;

type Action =
  | { type: "enqueue"; device: DeviceId; op: Operation }
  | { type: "status"; device: DeviceId; id: string; status: Operation["status"] }
  | { type: "sent"; device: DeviceId; id: string }
  | { type: "device"; device: DeviceId; change: Partial<Device> }
  | { type: "online"; device: DeviceId; online: boolean }
  | { type: "office"; change: (data: Data) => Data }
  | { type: "config"; config: DeliveryConfig }
  | { type: "failSend"; value: boolean }
  | { type: "deliver" }
  | { type: "reset" };

const newDevice = (): Device => ({ snapshot: null, online: true, failNext: false, outbox: [], synced: 0 });

function initial(today: string): State {
  const config = structuredClone(defaultConfig);
  return { server: loadData(today, config), devices: { a: newDevice(), b: newDevice() }, config, failSend: false, touched: false };
}

const patch = (state: State, id: DeviceId, change: Partial<Device>): State => ({ ...state, devices: { ...state.devices, [id]: { ...state.devices[id], ...change } } });
const setStatus = (outbox: Operation[], id: string, status: Operation["status"]) => outbox.map((op) => (op.id === id ? { ...op, status } : op));

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "enqueue":
      return { ...patch(state, action.device, { outbox: [...state.devices[action.device].outbox, action.op], notice: undefined }), touched: true };
    case "status":
      return patch(state, action.device, { outbox: setStatus(state.devices[action.device].outbox, action.id, action.status) });
    case "sent": {
      const device = state.devices[action.device];
      const op = device.outbox.find((o) => o.id === action.id);
      if (!op) return state;
      // La empresa no recibe nada sin conexión ni cuando el envío falla.
      if (!device.online) return patch(state, action.device, { outbox: setStatus(device.outbox, op.id, "guardada") });
      if (device.failNext) return patch(state, action.device, { failNext: false, outbox: setStatus(device.outbox, op.id, "error") });
      const notice = duplicateNotice(state.server, op);
      return {
        ...patch(state, action.device, { outbox: device.outbox.filter((o) => o.id !== op.id), synced: device.synced + 1, notice: notice ?? device.notice }),
        server: applyOperation(state.server, state.config, op, true, nowIso(state.server.today)),
      };
    }
    case "device":
      return patch(state, action.device, action.change);
    case "online":
      return patch(state, action.device, { online: action.online, snapshot: action.online ? null : (state.devices[action.device].snapshot ?? state.server) });
    case "office":
      return { ...state, server: action.change(state.server), touched: true };
    case "config":
      return { ...state, config: action.config, server: state.touched ? state.server : loadData(state.server.today, action.config) };
    case "failSend":
      return { ...state, failSend: action.value };
    case "deliver":
      return { ...state, server: deliverSends(state.server, state.failSend, nowIso(state.server.today)), failSend: false };
    case "reset":
      return initial(state.server.today);
  }
}

type Dispatch = React.Dispatch<Action>;

/** Envío automático de la cola de un móvil, una operación cada vez. */
function useSync(device: Device, id: DeviceId, dispatch: Dispatch) {
  const sending = device.outbox.find((op) => op.status === "enviando")?.id;
  const waiting = device.outbox.find((op) => op.status === "guardada")?.id;

  useEffect(() => {
    if (device.online && !sending && waiting) dispatch({ type: "status", device: id, id: waiting, status: "enviando" });
  }, [device.online, sending, waiting, id, dispatch]);

  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => dispatch({ type: "sent", device: id, id: sending }), 700);
    return () => clearTimeout(timer);
  }, [sending, id, dispatch]);
}

/** Lo que ve un móvil: lo último recibido más lo que él mismo ha registrado. */
function useView(state: State, device: Device) {
  return useMemo(
    () => device.outbox.reduce((data, op) => applyOperation(data, state.config, op, false, nowIso(data.today)), device.snapshot ?? state.server),
    [state.server, state.config, device.snapshot, device.outbox],
  );
}

function useStore(today: string) {
  const [state, dispatch] = useReducer(reducer, today, initial);
  useSync(state.devices.a, "a", dispatch);
  useSync(state.devices.b, "b", dispatch);
  const viewA = useView(state, state.devices.a);
  const viewB = useView(state, state.devices.b);

  const queued = state.server.sends.some((s) => s.status === "en_cola");
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(() => dispatch({ type: "deliver" }), 800);
    return () => clearTimeout(timer);
  }, [queued]);

  return useMemo(
    () => ({
      ...state,
      views: { a: viewA, b: viewB },
      pending: state.devices.a.outbox.length + state.devices.b.outbox.length,
      dispatch,
      office: (change: (data: Data) => Data) => dispatch({ type: "office", change }),
      setConfig: (config: DeliveryConfig) => dispatch({ type: "config", config }),
      setFailSend: (value: boolean) => dispatch({ type: "failSend", value }),
      reset: () => dispatch({ type: "reset" }),
    }),
    [state, viewA, viewB],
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

const DeviceContext = createContext<DeviceId>("a");
export const DeviceProvider = DeviceContext.Provider;

/** El móvil desde el que se está trabajando. */
export function useDevice() {
  const id = useContext(DeviceContext);
  const { devices, views, config, dispatch } = useDeliveries();
  return {
    id,
    ...devices[id],
    view: views[id],
    config,
    enqueue: (op: NewOperation) => dispatch({ type: "enqueue", device: id, op: { ...op, id: uid("op"), status: "guardada" } as Operation }),
    retry: (op: string) => dispatch({ type: "status", device: id, id: op, status: "guardada" }),
    setOnline: (online: boolean) => dispatch({ type: "online", device: id, online }),
    setFailNext: (failNext: boolean) => dispatch({ type: "device", device: id, change: { failNext } }),
  };
}
