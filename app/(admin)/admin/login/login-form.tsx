'use client'

import { Eye, EyeOff, KeyRound, Lock, LogIn } from 'lucide-react'
import { useActionState, useState } from 'react'
import { loginAction, type LoginActionState } from './actions'

const INITIAL_STATE: LoginActionState = { error: null }

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE)
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
            Jaśmin Rowy
          </p>
          <h1 className="text-lg font-semibold text-stone-900">Panel administratora</h1>
        </div>
      </div>

      <p className="mb-6 text-sm text-stone-600">
        Zaloguj się, aby zarządzać grafikiem rezerwacji, pokojami i gośćmi.
      </p>

      <form action={formAction} className="space-y-4">
        <div>
          <label
            htmlFor="admin-login"
            className="mb-1.5 block text-xs font-medium text-stone-700"
          >
            Login
          </label>
          <input
            id="admin-login"
            name="login"
            type="text"
            autoComplete="username"
            autoFocus
            required
            placeholder="Wpisz login"
            className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="mb-1.5 block text-xs font-medium text-stone-700"
          >
            Hasło
          </label>
          <div className="relative">
            <input
              id="admin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Wpisz hasło"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pl-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{state.error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          <span>{isPending ? 'Logowanie...' : 'Zaloguj się'}</span>
        </button>
      </form>
    </div>
  )
}
