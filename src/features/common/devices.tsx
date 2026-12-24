"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useState } from "react";
import { Drafts, DraftsContext } from "./drafts";

/**
 * Dos móviles independientes que comparten una empresa: cada uno con su conexión, su copia y su cola.
 * Lo usa cualquier funcionalidad; cada una aporta sus datos, sus operaciones y cómo se aplican.
 */
export type DeviceId = "a" | "b";
export type BaseOperation = { id: string; label: string; status: "guardada" | "enviando" | "error" };
export type Device<Data, Op> = {
  /** Copia que conserva el móvil mientras no tiene conexión. */
  snapshot: Data | null;
  online: boolean;
  failNext: boolean;
  outbox: Op[];
  synced: number;
  notice?: string;
};
export type DeviceState<Data, Config, Op> = {
  server: Data;
  devices: Record<DeviceId, Device<Data, Op>>;
  config: Config;
  failSend: boolean;
  /** Día en que empezó la demostración: al reiniciar se vuelve a él aunque se haya avanzado. */
  start: string;
  /** Empresa ya configurada: sus datos no se rehacen al cambiar la configuración. */
  live: boolean;
  /** Ya se ha hecho algo: cambiar la configuración no debe rehacer los datos de ejemplo. */
  touched: boolean;
};
export type Start<Config> = { today: string; /** Configuración de partida, si no es la de ejemplo. */ config?: Config; live?: boolean };
export type DeviceAction<Data, Config, Op> =
  | { type: "enqueue"; device: DeviceId; op: Op }
  | { type: "status"; device: DeviceId; id: string; status: BaseOperation["status"] }
  | { type: "sent"; device: DeviceId; id: string }
  | { type: "device"; device: DeviceId; change: Partial<Device<Data, Op>> }
  | { type: "online"; device: DeviceId; online: boolean }
  | { type: "office"; change: (data: Data) => Data }
  | { type: "config"; config: Config }
  | { type: "failSend"; value: boolean }
  | { type: "deliver" }
  | { type: "reset"; /** Otros datos de ejemplo, como los de una empresa grande. */ load?: (today: string, config: Config) => Data };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewOp<Op> = DistributiveOmit<Op, "id" | "status">;

export type DeviceStoreOptions<Data, Config, Op> = {
  name: string;
  defaultConfig: Config;
  load: (today: string, config: Config) => Data;
  today: (data: Data) => string;
  now: (today: string) => string;
  uid: (prefix: string) => string;
  /** Aplica una operación. `server` distingue lo recibido por la empresa de la vista previa del móvil. */
  apply: (data: Data, config: Config, op: Op, server: boolean, at: string) => Data;
  /** Aviso para quien envía algo que otra persona ya había registrado. */
  notice: (data: Data, op: Op) => string | undefined;
  /** Adapta lo ya registrado cuando cambia la configuración a mitad de uso. */
  reconfigure?: (data: Data, from: Config, to: Config) => Data;
  hasQueuedSends: (data: Data) => boolean;
  deliverSends: (data: Data, fail: boolean, at: string) => Data;
};

export function createDeviceStore<Data, Config, Op extends BaseOperation>(options: DeviceStoreOptions<Data, Config, Op>) {
  type State = DeviceState<Data, Config, Op>;
  type Action = DeviceAction<Data, Config, Op>;
  const now = (data: Data) => options.now(options.today(data));
  const newDevice = (): Device<Data, Op> => ({ snapshot: null, online: true, failNext: false, outbox: [], synced: 0 });

  function initial({ today, config: base, live = false }: Start<Config>, load = options.load): State {
    const config = structuredClone(base ?? options.defaultConfig);
    return { start: today, server: load(today, config), devices: { a: newDevice(), b: newDevice() }, config, failSend: false, touched: live, live };
  }

  const patch = (state: State, id: DeviceId, change: Partial<Device<Data, Op>>): State => ({ ...state, devices: { ...state.devices, [id]: { ...state.devices[id], ...change } } });
  const setStatus = (outbox: Op[], id: string, status: BaseOperation["status"]) => outbox.map((op) => (op.id === id ? { ...op, status } : op));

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
        const notice = options.notice(state.server, op);
        return {
          ...patch(state, action.device, { outbox: device.outbox.filter((o) => o.id !== op.id), synced: device.synced + 1, notice: notice ?? device.notice }),
          server: options.apply(state.server, state.config, op, true, now(state.server)),
        };
      }
      case "device":
        return patch(state, action.device, action.change);
      case "online":
        return patch(state, action.device, { online: action.online, snapshot: action.online ? null : (state.devices[action.device].snapshot ?? state.server) });
      case "office":
        return { ...state, server: action.change(state.server), touched: true };
      case "config": {
        // También la copia de un móvil sin conexión: si no, dejaría de reconocer su trabajo.
        const adapt = (device: Device<Data, Op>) => (device.snapshot && options.reconfigure ? { ...device, snapshot: options.reconfigure(device.snapshot, state.config, action.config) } : device);
        return { ...state, config: action.config, devices: { a: adapt(state.devices.a), b: adapt(state.devices.b) }, server: state.touched ? (options.reconfigure?.(state.server, state.config, action.config) ?? state.server) : options.load(options.today(state.server), action.config) };
      }
      case "failSend":
        return { ...state, failSend: action.value };
      case "deliver":
        return { ...state, server: options.deliverSends(state.server, state.failSend, now(state.server)), failSend: false };
      case "reset":
        return initial({ today: state.start, config: state.live ? state.config : undefined, live: state.live }, action.load);
    }
  }

  /** Envío automático de la cola de un móvil, una operación cada vez. */
  function useSync(device: Device<Data, Op>, id: DeviceId, dispatch: React.Dispatch<Action>) {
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
  function useView(state: State, device: Device<Data, Op>) {
    return useMemo(
      () => device.outbox.reduce((data, op) => options.apply(data, state.config, op, false, now(data)), device.snapshot ?? state.server),
      [state.server, state.config, device.snapshot, device.outbox],
    );
  }

  function useValue(start: Start<Config>, drafts: Drafts) {
    const [state, dispatch] = useReducer(reducer, start, (s) => initial(s));
    useSync(state.devices.a, "a", dispatch);
    useSync(state.devices.b, "b", dispatch);
    const viewA = useView(state, state.devices.a);
    const viewB = useView(state, state.devices.b);

    const queued = options.hasQueuedSends(state.server);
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
        setConfig: (config: Config) => dispatch({ type: "config", config }),
        setFailSend: (value: boolean) => dispatch({ type: "failSend", value }),
        reset: (load?: (today: string, config: Config) => Data) => { drafts.clear(); dispatch({ type: "reset", load }); },
      }),
      [state, viewA, viewB, drafts],
    );
  }

  const Context = createContext<ReturnType<typeof useValue> | null>(null);
  const DeviceContext = createContext<DeviceId>("a");

  function Provider({ children, ...start }: Start<Config> & { children: React.ReactNode }) {
    const [drafts] = useState(() => new Drafts(`gestio-a-medias-${options.name.toLowerCase()}${start.live ? "-empresa" : ""}`));
    return <DraftsContext.Provider value={drafts}><Context.Provider value={useValue(start, drafts)}>{children}</Context.Provider></DraftsContext.Provider>;
  }

  function useStore() {
    const store = useContext(Context);
    if (!store) throw new Error(`Falta el proveedor de ${options.name}`);
    return store;
  }

  /** El móvil desde el que se está trabajando. */
  function useDevice() {
    const id = useContext(DeviceContext);
    const { devices, views, config, dispatch } = useStore();
    return {
      id,
      ...devices[id],
      view: views[id],
      config,
      enqueue: (op: NewOp<Op>) => dispatch({ type: "enqueue", device: id, op: { ...op, id: options.uid("op"), status: "guardada" } as unknown as Op }),
      retry: (op: string) => dispatch({ type: "status", device: id, id: op, status: "guardada" }),
      setOnline: (online: boolean) => dispatch({ type: "online", device: id, online }),
      setFailNext: (failNext: boolean) => dispatch({ type: "device", device: id, change: { failNext } }),
      closeNotice: () => dispatch({ type: "device", device: id, change: { notice: undefined } }),
    };
  }

  return { Context, Provider, useStore, useDevice, DeviceProvider: DeviceContext.Provider };
}
