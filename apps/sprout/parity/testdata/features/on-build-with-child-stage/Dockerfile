
FROM busybox AS onbuildparent
ONBUILD RUN mkdir -p /out && echo -n yes >> /out/didrun

FROM onbuildparent AS base
RUN [ -f /out/didrun ] && touch /step1
RUN rm /out/didrun
RUN [ ! -f /out/didrun ] && touch /step2

FROM base AS child
RUN [ ! -f /out/didrun ] && touch /step3

FROM scratch
COPY --from=child /step* /
