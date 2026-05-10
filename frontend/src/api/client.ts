import axios from 'axios'
import type {
  Environment, ApiInfo, SyncLog, Page, LabelCount,
  SharedEndpoint, SyncResult, DashboardSummary, TrustedCertificate, ProxySettings,
  MultiGatewayTypeEntry, MultiGatewayTypeRow, SharedEndpointGroup, MultiVersionGroup
} from '../types'

const http = axios.create({ baseURL: '/api' })

export const environmentApi = {
  list: () => http.get<Environment[]>('/environments').then(r => r.data),
  get: (id: number) => http.get<Environment>(`/environments/${id}`).then(r => r.data),
  active: () => http.get<Environment>('/environments/active').then(r => r.data),
  create: (env: Environment) => http.post<Environment>('/environments', env).then(r => r.data),
  update: (id: number, env: Environment) => http.put<Environment>(`/environments/${id}`, env).then(r => r.data),
  activate: (id: number) => http.post<Environment>(`/environments/${id}/activate`).then(r => r.data),
  delete: (id: number) => http.delete(`/environments/${id}`),
  apimVersions: () => http.get<string[]>('/environments/apim-versions').then(r => r.data),
}

export const syncApi = {
  syncActive: () => http.post<SyncResult>('/sync').then(r => r.data),
  syncById: (id: number) => http.post<SyncResult>(`/sync/${id}`).then(r => r.data),
}

export interface ApiListParams {
  page?: number
  size?: number
  search?: string
  lifecycleStatus?: string
  gateway?: string
  sortBy?: string
  sortDir?: 'asc' | 'desc'
}

export const dcrApi = {
  register: (payload: {
    host: string; port: number
    adminUsername: string; adminPassword: string
    sslVerificationDisabled: boolean
  }) => http.post<{ clientId: string; clientSecret: string; clientName: string }>(
    '/dcr/register', payload
  ).then(r => r.data),
}

export const apiInfoApi = {
  list: (params: ApiListParams = {}) =>
    http.get<Page<ApiInfo>>('/apis', { params }).then(r => r.data),
  get: (id: number) => http.get<ApiInfo>(`/apis/${id}`).then(r => r.data),
  filterGateways: () => http.get<string[]>('/apis/filters/gateways').then(r => r.data),
  filterStatuses: () => http.get<string[]>('/apis/filters/lifecycle-statuses').then(r => r.data),
}

export const proxyApi = {
  get: () => http.get<ProxySettings>('/proxy').then(r => r.data),
  save: (s: ProxySettings) => http.put<ProxySettings>('/proxy', s).then(r => r.data),
}

export const certificateApi = {
  list: () => http.get<TrustedCertificate[]>('/certificates').then(r => r.data),
  add: (payload: { alias: string; pemContent: string }) =>
    http.post<TrustedCertificate>('/certificates', payload).then(r => r.data),
  delete: (id: number) => http.delete(`/certificates/${id}`),
}

export const logApi = {
  list: (page = 0, size = 100, environmentId?: number) =>
    http.get<Page<SyncLog>>('/logs', { params: { page, size, environmentId } }).then(r => r.data),
}

export const dashboardApi = {
  summary: () => http.get<DashboardSummary>('/dashboard/summary').then(r => r.data),
  apisByGateway: () => http.get<LabelCount[]>('/dashboard/apis-by-gateway').then(r => r.data),
  apisByLifecycle: () => http.get<LabelCount[]>('/dashboard/apis-by-lifecycle').then(r => r.data),
  versionsByApi: () => http.get<LabelCount[]>('/dashboard/versions-by-api').then(r => r.data),
  sharedEndpoints: () => http.get<SharedEndpoint[]>('/dashboard/shared-endpoints').then(r => r.data),
  multiGatewayType: () => http.get<MultiGatewayTypeEntry[]>('/dashboard/multi-gateway-type').then(r => r.data),
}

export const reportApi = {
  multiGatewayType: () => http.get<MultiGatewayTypeRow[]>('/reports/multi-gateway-type').then(r => r.data),
  sharedEndpoints: (mode: 'ALL' | 'SAME_VERSION' | 'NON_PUBLISHED' = 'ALL') =>
    http.get<SharedEndpointGroup[]>('/reports/shared-endpoints', { params: { mode } }).then(r => r.data),
  multiVersion: () => http.get<MultiVersionGroup[]>('/reports/multi-version').then(r => r.data),
}
