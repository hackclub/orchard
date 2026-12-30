
FROM alpine AS base
RUN mkdir /out && cat /sys/fs/cgroup/memory.max > /out/memory
FROM scratch
COPY --from=base /out /
