
FROM busybox AS onbuildbase
ONBUILD RUN mkdir -p /out && echo -n 11 >> /out/foo

FROM onbuildbase AS child

FROM child AS base
FROM scratch
COPY --from=base /out /
