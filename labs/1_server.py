"""Level 1: a web server made from nothing but a socket.

Run it:  python 1_server.py
No packages needed. It starts a server, visits it 8 times at once, and measures.
"""
import socket
import threading
import time


def answer(connection):
    """Read one HTTP request as plain text and write one answer as plain text."""
    request = connection.recv(4096).decode()
    method, path, _ = request.split(" ", 2)
    time.sleep(0.2)  # the server has to look something up
    if method == "GET" and path == "/hello":
        status, body = "200 OK", "Hello from a socket!\n"
    else:
        status, body = "404 Not Found", f"Nothing lives at {path}\n"
    head = f"HTTP/1.1 {status}\r\nContent-Type: text/plain\r\nContent-Length: {len(body.encode())}\r\nConnection: close\r\n\r\n"
    connection.sendall((head + body).encode())
    connection.close()


def serve(listener, threads):
    """Take visitors from the door, one after another. Serve them here, or give each to a helper."""
    while True:
        try:
            connection, _ = listener.accept()
        except OSError:
            return  # the door was closed
        if threads:
            threading.Thread(target=answer, args=(connection,)).start()
        else:
            answer(connection)


def visit(port, path):
    with socket.create_connection(("127.0.0.1", port)) as s:
        s.sendall(f"GET {path} HTTP/1.1\r\nHost: localhost\r\n\r\n".encode())
        reply = b""
        while part := s.recv(4096):
            reply += part
    return reply.decode()


def measure(threads):
    listener = socket.create_server(("127.0.0.1", 0), backlog=64)
    port = listener.getsockname()[1]
    threading.Thread(target=serve, args=(listener, threads), daemon=True).start()
    if not threads:
        print(visit(port, "/hello"))
    times = []

    def visitor():
        start = time.perf_counter()
        visit(port, "/hello")
        times.append(time.perf_counter() - start)

    crowd = [threading.Thread(target=visitor) for _ in range(8)]
    for c in crowd: c.start()
    for c in crowd: c.join()
    listener.close()
    return min(times), max(times)


if __name__ == "__main__":
    for name, threads in [("one at a time", False), ("a helper for each", True)]:
        quick, slow = measure(threads)
        print(f"8 visitors, {name:18} quickest {quick:.1f} s   slowest {slow:.1f} s")
