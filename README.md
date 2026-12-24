# rowflow

The new single-player version (six lanes on the Bosbaan, or a duel at Henley) is at `/regatta/`. Its design is in `docs/regatta-design.md`.

features:

- [x] global timer
- [x] message who won
- [x] restart game when finished
- [x] add name entry
- [x] lobby, countdown and shared start
----
- [ ] add person rowing
- [ ] interface to customize suit and stickering
- [ ] background
- [ ] water splash animation catch
- [x] add distance counter and finish
- [ ] make better boat and oar models



fixes:
- [ ] Refactor
- [ ] add variables to physics
- [ ] change perspective to show multiple boats


## Instructions
```
npm install
echo "NODE_ENV=development" > .env
npm start
```

You can use nodemon to get auto-reload for development

```
nodemon start
```
