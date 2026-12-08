"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { configureApiClient } from "@/lib/api/client";
import { endSession } from "@/features/auth/authSlice";
import { makeStore, type AppStore } from "./index";

function createConfiguredStore(): AppStore {
  const store = makeStore();
  // A 401 (or a wrong-token 403) from any API call ends the session.
  configureApiClient({ onSessionEnd: (reason) => store.dispatch(endSession(reason)) });
  return store;
}

export default function StoreProvider({ children }: { children: React.ReactNode }) {
  // Lazy initial state: the store is created exactly once per client.
  const [store] = useState(createConfiguredStore);
  return <Provider store={store}>{children}</Provider>;
}
