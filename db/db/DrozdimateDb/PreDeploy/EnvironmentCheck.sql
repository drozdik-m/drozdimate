
IF '$(ENVIRONMENT)' NOT IN ('LOCAL', 'STAGING', 'PRODUCTION')
BEGIN
     THROW 50000, N'Invalid environment specified. Please set the ENVIRONMENT variable to LOCAL, STAGING, or PRODUCTION.', 1;
END