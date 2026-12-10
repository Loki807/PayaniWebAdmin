import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { apiBaseUrlProviders, appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

/**
 * On the server, API_INTERNAL_URL (when set) points the API clients at the gateway inside the network, for example
 * http://gateway:8080 in docker compose; browsers keep using the public address from the environment file.
 */
const internalApiUrl = process.env['API_INTERNAL_URL'];

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    ...(internalApiUrl ? apiBaseUrlProviders(internalApiUrl) : []),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
