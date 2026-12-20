# WheelsOnRoad demo fleet

The catalog contains 150 motorcycles and 150 cars, 50 per filter. The bike thresholds are inclusive at 200, 500 and 1300 cc respectively. Different models can share an engine. The highest band includes sport touring and naked models. Car categories are editorial. Rates, deposits, Bengaluru location and availability are simulated.

Start the API with the wheelsonroad database or set WHEELS_IMPORT=true on a development database. Back up first. Each new fleet.json digest triggers one import. Stable identifiers preserve references. Only generated numbered demo vehicles are archived after the import count check. Do not run the old destructive seed script. To check data without connecting, run 
`node -e "const c=require('./catalog'); c.validate(); require('./fleet.json').forEach(c.documentFor)"` in backend.

## Sources and reuse

* Car engine and trim data adapted from [gor3a/vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models), data/csv/engines.csv. The derived catalog database is offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The machine-readable database is fleet.json.
* Model information and motorcycle specifications come from English Wikipedia contributors. Each revision is linked at https://en.wikipedia.org/w/index.php?oldid= followed by the revision field. Adapted Wikipedia content is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Specifications represent selected versions and markets.
* Photos are linked Wikimedia Commons thumbnails. See file, credit, license and licenseUrl in each record and the links on the details screen. Each photograph retains its own terms. Photos illustrate a model and may differ in year, trim or market.
