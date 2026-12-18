# beefsms for omp

Merge the beefsms entry from models.yml and the roles from config.yml into the
corresponding files under ~/.omp/agent. Set OPENAI_API_KEY in your local
environment and OPENAI_MODEL to happy/glm-5.3-plus if your launcher uses it.
The example endpoint uses HTTP. Use a trusted private connection or replace
baseUrl with your HTTPS gateway before sending credentials.

For gateway discovery and /login, copy extensions/beefsms-provider.ts into
~/.omp/agent/extensions. It reads the adjacent agent directory's models.yml
and filters configured models against the live list. Add new model definitions
to models.yml when the gateway changes. Run omp models refresh followed by
omp models beefsms to verify the catalog.

GLM is the default. Daybreak V2 handles auxiliary roles including vision.
V1 is available for manual selection and timed out in initial testing.
The Daybreak limits are inherited from the previous configuration.
