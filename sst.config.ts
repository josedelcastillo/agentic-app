/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "kinder-photos",
      removal: input?.stage === "prod" ? "retain" : "remove",
      home: "aws",
      providers: { aws: { region: "us-east-1" } },
    };
  },

  async run() {
    const isProd = $app.stage === "prod";

    const anthropicKey = new sst.Secret("AnthropicApiKey");

    const bucket = new sst.aws.Bucket("Photos", {
      cors: {
        allowMethods: ["PUT", "GET"],
        allowOrigins: ["*"],
        allowHeaders: ["*"],
        maxAge: "1 hour",
      },
    });

    new aws.s3.BucketLifecycleConfigurationV2(
      "PhotosLifecycle",
      {
        bucket: bucket.name,
        rules: [
          {
            id: "raw-to-glacier-ir",
            status: "Enabled",
            filter: { prefix: "raw/" },
            transitions: [
              { days: 180, storageClass: "GLACIER_IR" },
            ],
          },
        ],
      }
    );

    const table = new sst.aws.Dynamo("KinderPhotos", {
      fields: {
        pk: "string",
        sk: "string",
        gsi1pk: "string",
        gsi1sk: "string",
        gsi2pk: "string",
        gsi2sk: "string",
        gsi3pk: "string",
        gsi3sk: "string",
      },
      primaryIndex: { hashKey: "pk", rangeKey: "sk" },
      globalIndexes: {
        gsi1: { hashKey: "gsi1pk", rangeKey: "gsi1sk" },
        gsi2: { hashKey: "gsi2pk", rangeKey: "gsi2sk" },
        gsi3: { hashKey: "gsi3pk", rangeKey: "gsi3sk" },
      },
    });

    const userPool = new sst.aws.CognitoUserPool("Users", {
      usernames: ["email"],
      transform: {
        userPool: {
          schemas: [
            {
              name: "child_ids",
              attributeDataType: "String",
              mutable: true,
              stringAttributeConstraints: {
                minLength: "0",
                maxLength: "2048",
              },
            },
          ],
          autoVerifiedAttributes: ["email"],
        },
      },
    });

    new aws.cognito.UserGroup("AdminsGroup", {
      userPoolId: userPool.id,
      name: "admins",
      description: "Administradores",
    });
    new aws.cognito.UserGroup("TeachersGroup", {
      userPoolId: userPool.id,
      name: "teachers",
      description: "Profesoras",
    });
    new aws.cognito.UserGroup("ParentsGroup", {
      userPoolId: userPool.id,
      name: "parents",
      description: "Padres y madres",
    });

    const userPoolClient = userPool.addClient("Web", {
      transform: {
        client: {
          allowedOauthFlows: ["code"],
          allowedOauthScopes: ["openid", "email"],
          allowedOauthFlowsUserPoolClient: true,
          callbackUrls: isProd
            ? ["https://placeholder.example.com/auth/callback"]
            : ["http://localhost:3000/auth/callback"],
          logoutUrls: isProd
            ? ["https://placeholder.example.com/"]
            : ["http://localhost:3000/"],
          supportedIdentityProviders: ["COGNITO"],
        },
      },
    });

    const userPoolDomain = new aws.cognito.UserPoolDomain("UserPoolDomain", {
      userPoolId: userPool.id,
      domain: $interpolate`kp-${$app.stage}-${userPool.id}`.apply((s) =>
        s.replace(/[^a-z0-9-]/gi, "").slice(0, 60).toLowerCase()
      ),
    });

    const tagger = new sst.aws.Function("TagPhoto", {
      handler: "infra/lambdas/tag-photo/handler.handler",
      link: [bucket, table, anthropicKey],
      timeout: "60 seconds",
      memory: "1024 MB",
      environment: {
        PHOTOS_TABLE: table.name,
        ANTHROPIC_API_KEY: anthropicKey.value,
      },
      nodejs: { install: ["sharp"] },
    });

    bucket.notify({
      notifications: [
        {
          name: "TagOnRawUpload",
          function: tagger.arn,
          events: ["s3:ObjectCreated:*"],
          filterPrefix: "raw/",
        },
      ],
    });

    const web = new sst.aws.Nextjs("Web", {
      link: [bucket, table, userPool, userPoolClient, anthropicKey],
      environment: {
        PHOTO_BUCKET: bucket.name,
        PHOTOS_TABLE: table.name,
        COGNITO_USER_POOL_ID: userPool.id,
        COGNITO_CLIENT_ID: userPoolClient.id,
        COGNITO_REGION: aws.getRegionOutput().name,
        COGNITO_DOMAIN: $interpolate`${userPoolDomain.domain}.auth.${aws.getRegionOutput().name}.amazoncognito.com`,
        COGNITO_REDIRECT_URI: isProd
          ? "https://placeholder.example.com/auth/callback"
          : "http://localhost:3000/auth/callback",
        ANTHROPIC_API_KEY: anthropicKey.value,
      },
    });

    new aws.cloudwatch.MetricAlarm("MonthlyBudgetAlarm", {
      name: $interpolate`kp-${$app.stage}-budget`,
      namespace: "AWS/Billing",
      metricName: "EstimatedCharges",
      dimensions: { Currency: "USD" },
      statistic: "Maximum",
      period: 21600,
      evaluationPeriods: 1,
      threshold: 5,
      comparisonOperator: "GreaterThanThreshold",
      treatMissingData: "notBreaching",
    });

    return {
      url: web.url,
      bucket: bucket.name,
      table: table.name,
      userPool: userPool.id,
      cognitoDomain: userPoolDomain.domain,
    };
  },
});
