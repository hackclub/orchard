
FROM scratch AS build
COPY Dockerfile /out

FROM scratch
COPY --from=build /out /
