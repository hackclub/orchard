
FROM busybox AS onbuildbase
ONBUILD COPY --from=alpine /etc/alpine-release /out/alpine-release2

	FROM onbuildbase AS base
	RUN cat /out/alpine-release2 > /out/alpine-release3
	FROM scratch
	COPY --from=base /out /
	