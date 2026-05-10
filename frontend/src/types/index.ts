export type AuthType = 'CLIENT_CREDENTIALS' | 'PASSWORD_GRANT'

export interface Environment {
  id?: number
  name: string
  host: string
  port: number
  clientId: string
  clientSecret: string
  authType: AuthType
  adminUsername?: string
  adminPassword?: string
  apiVersion: string
  apimVersion: string
  sslVerificationDisabled: boolean
  active: boolean
  lastSyncAt?: string
  createdAt?: string
}

export interface GatewayDeployment {
  id: number
  gatewayName: string
  gatewayType?: string
  displayOnDevportal?: string
}

export interface ApiInfo {
  id: number
  apimId: string
  name: string
  version: string
  context?: string
  lifeCycleStatus?: string
  throttlingPolicy?: string
  productionEndpoint?: string
  deployments: GatewayDeployment[]
  syncedAt: string
}

export interface SyncLog {
  id: number
  timestamp: string
  httpMethod?: string
  url?: string
  statusCode?: number
  level: 'INFO' | 'WARN' | 'ERROR'
  message?: string
  responseBody?: string
  durationMs?: number
  environment?: { id: number; name: string }
}

export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface LabelCount {
  label: string
  count: number
}

export interface SharedEndpoint {
  endpoint: string
  count: number
  apiNames: string[]
}

export interface SyncResult {
  total: number
  upserted: number
  errors: number
  message: string
}

export interface DashboardSummary {
  totalApis: number
  deployedApis: number
  retiredApis: number
  deprecatedApis: number
  multiGatewayTypeApis?: number
}

export interface MultiGatewayTypeEntry {
  name: string
  version: string
  context?: string
  status?: string
  gateways: string[]
}

// Report types
export interface ReportApiItem {
  name: string
  context?: string
  version: string
  status?: string
}

export interface MultiGatewayTypeRow {
  name: string
  context?: string
  version: string
  status?: string
  gateways: string[]
}

export interface SharedEndpointGroup {
  endpoint: string
  apis: ReportApiItem[]
}

export interface MultiVersionGroup {
  apiName: string
  versions: ReportApiItem[]
}

export interface ProxySettings {
  id?: number
  enabled: boolean
  host?: string
  port?: number
  username?: string
  password?: string
  noProxy?: string
}

export interface TrustedCertificate {
  id: number
  alias: string
  pemContent?: string
  subject?: string
  issuer?: string
  expiresAt?: string
  addedAt?: string
}
