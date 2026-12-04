targetScope = 'subscription'

@minLength(1)
@maxLength(64)
param environmentName string

param location string

param staticWebAppLocation string = ''

@allowed([
  'Free'
  'Standard'
])
param staticWebAppSku string = 'Free'

@maxLength(90)
param resourceGroupName string = ''

@maxLength(40)
param staticWebAppName string = ''

@maxLength(253)
param staticWebAppCustomDomain string = ''

var resourceToken = toLower(uniqueString(subscription().id, environmentName, location))
var resolvedResourceGroupName = !empty(resourceGroupName) ? resourceGroupName : 'rg-${environmentName}'
var resolvedStaticWebAppName = !empty(staticWebAppName) ? staticWebAppName : 'stapp-${resourceToken}'
var resolvedStaticWebAppLocation = !empty(staticWebAppLocation) ? staticWebAppLocation : location
var tags = {
  'azd-env-name': environmentName
  application: 'cloud-pattern-lab'
}

resource resourceGroup 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resolvedResourceGroupName
  location: location
  tags: tags
}

module staticWebApp './modules/staticWebApp.bicep' = {
  name: 'staticWebApp-${resourceToken}'
  scope: resourceGroup
  params: {
    name: resolvedStaticWebAppName
    location: resolvedStaticWebAppLocation
    sku: staticWebAppSku
    tags: tags
    serviceName: 'web'
    customDomainName: staticWebAppCustomDomain
  }
}

output AZURE_LOCATION string = location
output AZURE_STATIC_WEB_APP_LOCATION string = resolvedStaticWebAppLocation
output AZURE_RESOURCE_GROUP string = resourceGroup.name
output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.outputs.name
output AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN string = staticWebApp.outputs.customDomainName
output SERVICE_WEB_URI string = 'https://${staticWebApp.outputs.defaultHostname}'
