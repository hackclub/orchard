
FROM busybox
RUN --mount=target=/context [ "$(cat /context/testfile)" == "contents0" ]
