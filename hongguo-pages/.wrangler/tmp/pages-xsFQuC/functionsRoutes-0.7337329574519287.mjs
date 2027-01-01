import { onRequestGet as __api_playback__seriesId___vid__mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/playback/[seriesId]/[vid].mjs"
import { onRequestOptions as __api_auth_login_mjs_onRequestOptions } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/auth/login.mjs"
import { onRequestPost as __api_auth_login_mjs_onRequestPost } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/auth/login.mjs"
import { onRequestPost as __api_auth_logout_mjs_onRequestPost } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/auth/logout.mjs"
import { onRequestGet as __api_auth_session_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/auth/session.mjs"
import { onRequestGet as __api_auth_status_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/auth/status.mjs"
import { onRequestGet as __api_playback_config_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/playback/config.mjs"
import { onRequestPost as __api_playback_config_mjs_onRequestPost } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/playback/config.mjs"
import { onRequestDelete as __api_playback_identity_mjs_onRequestDelete } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/playback/identity.mjs"
import { onRequestGet as __api_playback_identity_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/playback/identity.mjs"
import { onRequestGet as __api_detail__seriesId__mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/detail/[seriesId].mjs"
import { onRequestGet as __api_catalog_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/catalog.mjs"
import { onRequestGet as __api_cover_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/cover.mjs"
import { onRequestGet as __api_resolve_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/resolve.mjs"
import { onRequestGet as __api_search_mjs_onRequestGet } from "/home/user/hongguo-android-cast/hongguo-pages/functions/api/search.mjs"

export const routes = [
    {
      routePath: "/api/playback/:seriesId/:vid",
      mountPath: "/api/playback/:seriesId",
      method: "GET",
      middlewares: [],
      modules: [__api_playback__seriesId___vid__mjs_onRequestGet],
    },
  {
      routePath: "/api/auth/login",
      mountPath: "/api/auth",
      method: "OPTIONS",
      middlewares: [],
      modules: [__api_auth_login_mjs_onRequestOptions],
    },
  {
      routePath: "/api/auth/login",
      mountPath: "/api/auth",
      method: "POST",
      middlewares: [],
      modules: [__api_auth_login_mjs_onRequestPost],
    },
  {
      routePath: "/api/auth/logout",
      mountPath: "/api/auth",
      method: "POST",
      middlewares: [],
      modules: [__api_auth_logout_mjs_onRequestPost],
    },
  {
      routePath: "/api/auth/session",
      mountPath: "/api/auth",
      method: "GET",
      middlewares: [],
      modules: [__api_auth_session_mjs_onRequestGet],
    },
  {
      routePath: "/api/auth/status",
      mountPath: "/api/auth",
      method: "GET",
      middlewares: [],
      modules: [__api_auth_status_mjs_onRequestGet],
    },
  {
      routePath: "/api/playback/config",
      mountPath: "/api/playback",
      method: "GET",
      middlewares: [],
      modules: [__api_playback_config_mjs_onRequestGet],
    },
  {
      routePath: "/api/playback/config",
      mountPath: "/api/playback",
      method: "POST",
      middlewares: [],
      modules: [__api_playback_config_mjs_onRequestPost],
    },
  {
      routePath: "/api/playback/identity",
      mountPath: "/api/playback",
      method: "DELETE",
      middlewares: [],
      modules: [__api_playback_identity_mjs_onRequestDelete],
    },
  {
      routePath: "/api/playback/identity",
      mountPath: "/api/playback",
      method: "GET",
      middlewares: [],
      modules: [__api_playback_identity_mjs_onRequestGet],
    },
  {
      routePath: "/api/detail/:seriesId",
      mountPath: "/api/detail",
      method: "GET",
      middlewares: [],
      modules: [__api_detail__seriesId__mjs_onRequestGet],
    },
  {
      routePath: "/api/catalog",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_catalog_mjs_onRequestGet],
    },
  {
      routePath: "/api/cover",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_cover_mjs_onRequestGet],
    },
  {
      routePath: "/api/resolve",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_resolve_mjs_onRequestGet],
    },
  {
      routePath: "/api/search",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_search_mjs_onRequestGet],
    },
  ]