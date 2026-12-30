
FROM busybox AS onbuildbase
ONBUILD COPY --from=alpine /etc/alpine-release /out/alpine-release2

FROM alpine AS onbuildbase2
ONBUILD RUN --mount=type=bind,target=/in,from=inputstage mkdir /out && cat /in/foo > /out/bar && cat /in/out/alpine-release2 > /out/bar2

	FROM onbuildbase AS inputstage
	RUN cat /out/alpine-release2 > /out/alpine-release4
	RUN echo -n foo > /foo
	FROM onbuildbase2 AS base
	RUN echo -n bar3 > /out/bar3
	FROM scratch
	COPY --from=base /out /
	